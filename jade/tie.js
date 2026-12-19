import * as T from 'three';
import {weave} from './materials.js';
import {height} from './suspension.js';

const point=(...args)=>new T.Vector3(...args);
const knot=point(.946,1.922,-.18);
function fabric(parent,geometry){
  const m=new T.Mesh(geometry,weave);
  parent.add(m);
  m.castShadow=m.receiveShadow=true;
  return m;
}

// Closed, rounded selvages. The two faces never collapse onto one another.
const cols=40;
function ribbon(parent,n,length,width,damage=null){
  const geo=new T.PlaneGeometry(1,1,cols,n);
  const {uv,position}=geo.attributes;
  for(let i=0;i<=n;i++)for(let j=0;j<=cols;j++){
    uv.setXY(i*(cols+1)+j,width*2.7*Math.cos(j*2*Math.PI/cols),length*4*i/n);
  }
  const cloth=fabric(parent,geo);
  cloth.frustumCulled=false;
  // Interlining shows through the lost outer shell along the neck and split end.
  if(damage){
    const mask=new T.BufferAttribute(new Float32Array(position.count),1);
    for(let i=0;i<=n;i++)for(let j=0;j<=cols;j++){
      mask.setX(i*(cols+1)+j,damage(i/n,Math.cos(j*2*Math.PI/cols)));
    }
    geo.setAttribute('lining',mask);
    cloth.material=weave.clone();
    cloth.material.onBeforeCompile=shader=>{
      shader.vertexShader='attribute float lining; varying float core;\n'+shader.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\ncore=lining;');
      shader.fragmentShader='varying float core;\n'+shader.fragmentShader
        .replace('#include <map_fragment>',`#include <map_fragment>
          float lint=fract(sin(dot(floor(vMapUv*410.),vec2(12.98,78.23)))*43758.5);
          float worn=smoothstep(.38,.58,core+.16*(lint-.5));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.804,.683)*(.67+.33*lint),worn);`);
    };
    cloth.material.customProgramCacheKey=()=>'exposed-lining';
  }
  // Sparse broken yarns anchored to the moving selvedge.
  const fibers=damage?14:4;
  const count=n*fibers;
  const yarn=new T.BufferGeometry();
  const strands=new T.BufferAttribute(new Float32Array(count*6),3);
  yarn.setAttribute('position',strands);
  const fuzz=new T.LineSegments(yarn,new T.LineBasicMaterial({color:damage?0xeee2cb:0xc9af94,transparent:true,opacity:damage?.68:.45}));
  fuzz.frustumCulled=false;
  parent.add(fuzz);
  return section=>{
    for(let i=0;i<=n;i++)for(let j=0;j<=cols;j++){
      const angle=j*2*Math.PI/cols;
      const u=Math.cos(angle),v=Math.sin(angle);
      const edge=Math.sign(v)*Math.pow(Math.abs(v),.42);
      const p=section(i,i/n,u,edge);
      position.setXYZ(i*(cols+1)+j,p.x,p.y,p.z);
    }
    for(let k=0;k<count;k++){
      const tornEnd=damage&&n===16&&k%3===0;
      const i=tornEnd?n-1:Math.floor(k/fibers);
      const u=tornEnd?Math.sin(k*71):k%2?1:-1;
      const fraction=tornEnd?1:(k%fibers)/fibers;
      const t=(i+fraction)/n;
      const start=section(i,t,u,0);
      start.lerp(section(i+1,t,u,0),fraction);
      const f=damage?.48+damage(t,u)*1.35:.74;
      strands.setXYZ(2*k,start.x,start.y,start.z);
      strands.setXYZ(2*k+1,start.x+f*.008*Math.sin(13*k),
        start.y+f*(tornEnd?-.009*(1+.62*Math.sin(k)):.012*u),
        start.z+f*.011*Math.cos(5*k));
    }
    strands.needsUpdate=true;
    position.needsUpdate=true;
    geo.computeVertexNormals();
  };
}

export function dress(body,scene){
  // Bias-cut neckband, lying flat against the neck and twisting at the knot.
  // Sample both edges of the collar against the cast, including the mane.
  const cast=body.getObjectByName('Cast').geometry.attributes.position;
  const count=112, radii=new Float32Array(count);
  for(let i=0;i<cast.count;i++){
    const x=cast.getX(i)-.553,z=cast.getZ(i);
    const a=Math.atan2(z,x);
    const level=2.034-.119*Math.cos(a)+.024*Math.sin(2*a);
    if(x>.51||x<-.62||Math.abs(cast.getY(i)-level)>.057)continue;
    const k=(Math.round((a+.425)*count/(2*Math.PI))+count)%count;
    radii[k]=Math.max(radii[k],Math.hypot(x,z));
  }
  const fit=Array.from(radii,(_,i)=>Math.max(...Array.from({length:11},
    (_,j)=>radii[(i+j-5+count)%count]-.0024*(j-5)**2)));
  const behind=(t,u)=>T.MathUtils.smoothstep(t+.025*Math.sin(8*u+67*t),.45,.55)
    *(1-T.MathUtils.smoothstep(t+.026*u,.945,.995));
  ribbon(body,112,2.65,.076,behind)((i,t,u,v)=>{
    const a=2*Math.PI*t-.425;
    const crease=.011*v+.009*Math.sin(6*a+u*3)+.006*Math.sin(13*a);
    const w=(.041+.011*Math.sin(3*a))*(1-behind(t,u)*(.43+.09*Math.sin(119*t)));
    const r=(fit[(i+111)%112]+2*fit[i%112]+fit[(i+1)%112])*.25;
    const radius=r+.022+crease-.009*u;
    return point(.553+radius*Math.cos(a),
      2.034-.119*Math.cos(a)+w*u+.024*Math.sin(2*a),radius*Math.sin(a));
  });
  // Fold the broad end diagonally across the tucked loop.
  ribbon(body,48,.27,.13)((i,t,u,v)=>{
    const a=-2.02+4.48*t;
    const w=.068+.014*Math.cos(a);
    const d=.085+.016*v-.013*u+.008*Math.sin(4*u+2*a);
    return point(knot.x+d*Math.cos(a)+.041*Math.sin(a),
      knot.y+w*u-.029*Math.sin(a)-.013*Math.cos(3*a+u),
      knot.z+.113*Math.sin(a)-.037*Math.cos(a));
  });
  ribbon(body,32,.185,.14)((i,t,u,v)=>{
    const a=2*t-1,w=(.069+.037*t)*(1-.29*a**8);
    return point(knot.x+.021+.014*v+.013*Math.cos(5*u)+.036*u,
      knot.y+.078*a+.019*u,knot.z+w*u);
  });
  return [blade(scene,.94,.213,false),blade(scene,.492,.089,true)];
}

// A chain of constrained sections in world space carries the folds of each blade.
// The top follows the knot, the other points retain their momentum as the toy moves.
function blade(scene,length,width,short){
  const n=16,ds=length/n;
  const torn=(t,u)=>Math.max(T.MathUtils.smoothstep(t+.05*Math.sin(u*16),.88,.999),
    .78*T.MathUtils.smoothstep(u+.18*Math.sin(19*t),.52,1));
  const surface=ribbon(scene,n,length,width,short?torn:null);
  const nodes=Array.from({length:n+1},(_,i)=>knot.clone().add(point(.06,-i*ds,0)));
  const prev=nodes.map(p=>p.clone());
  const anchor=point(),vel=point(),diff=point();
  function step(r,dt,reset=false){
    const c=Math.cos(r.a),s=Math.sin(r.a);
    anchor.copy(knot).add(point(short?-.041:.062,short?.059:-.04,short?-.097:0));
    const h=anchor.y-height;
    anchor.set(r.x+c*anchor.x-s*h,r.y+s*anchor.x+c*h,anchor.z);
    nodes[0].copy(anchor);
    for(let i=1;i<=n;i++){
      const p=nodes[i];
      if(reset){
        p.copy(anchor).add(point(short?0:.011*i,-i*ds*.91,short?-.009*i:0));
        prev[i].copy(p);
      }
      vel.subVectors(p,prev[i]).multiplyScalar(Math.exp(-(r.gravity?5.4:4.3)*dt));
      prev[i].copy(p);
      p.add(vel);
      p.y-=(r.gravity??1.62)*dt*dt;
      p.z+=dt*dt*((short?-.414:-.127)-p.z)*12;
    }
    // Bend resistance spreads an impulse along the heavy folded cloth.
    for(let pass=0;pass<12;pass++){
      for(let i=1;i<n;i++){
        diff.addVectors(nodes[i-1],nodes[i+1]).multiplyScalar(.5).sub(nodes[i]);
        nodes[i].addScaledVector(diff,.17);
        nodes[i+1].addScaledVector(diff,-.085);
        if(i>1)nodes[i-1].addScaledVector(diff,-.085);
      }
      for(let i=1;i<=n;i++){
        const a=nodes[i-1],b=nodes[i];
        diff.subVectors(b,a);
        diff.multiplyScalar((1-ds/Math.max(.00001,diff.length()))*(i===1?1:.5));
        b.sub(diff);
        if(i>1)a.add(diff);
        // Approximate the chest envelope in pony space.
        const x=(b.x-r.x)*c+(b.y-r.y)*s;
        const y=(b.y-r.y)*c-(b.x-r.x)*s;
        const knee=.208*Math.exp(-((y+.45)**2)/.055);
        const limit=short ? .904-.086*(.5-y) : 1.055-.131*Math.max(0,y)+knee;
        if(x<limit){b.x+=c*(limit-x);b.y+=s*(limit-x);}
      }
    }
  }
  function draw(){
    surface((i,t,u,v)=>{
      const p=nodes[i],a=(short?.87+1.09*t:.49)+.138*Math.sin(5*t)+1.1*(p.z-anchor.z);
      const taper=short?1-.24*t-.22*Math.sin(t*4.1)**2:Math.min(1,5*(1-t)+.06);
      const w=u*width*.5*(.79+.29*Math.sin(t*2.3))*taper;
      const hem=.004*Math.exp(-((Math.abs(u)-.87)**2)/.008);
      const fold=(short?.007:.014)*Math.cos(4*u+2*t)+.008*Math.sin(8*u-t)*Math.exp(-4*t)
        +v*(.012+hem)*Math.min(1,taper*3);
      return point(p.x+w*Math.sin(a)+fold*Math.cos(a),p.y+.012*u+(short&&i===n?.011*Math.sin(12*u)+.008*Math.sin(31*u):0),
        p.z+w*Math.cos(a)-fold*Math.sin(a));
    });
  }
  return {step,draw};
}
