import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createFirelight,flight,sampleLight} from './firelight.js';
import {night} from './night.js';

async function backdrop(compact){
  if(typeof OffscreenCanvas!=='undefined'&&typeof Worker!=='undefined'){
    let worker,timer;
    try{
      worker=new Worker(new URL('./paint.worker.js',import.meta.url),{type:'module'});
      return await new Promise((resolve,reject)=>{
        timer=setTimeout(()=>reject(new Error('Sky paint timeout')),6000);
        worker.onmessage=({data})=>{
          const {pixels,width,height,seed}=data;
          const bytes=new Uint8Array(pixels);
          // The painted sky is opaque, including the centre of its top row.
          if(!width||!height||bytes.length!==width*height*4||bytes[4*Math.floor(width/2)+3]!==255){
            reject(new Error('Empty sky texture'));
            return;
          }
          const sky=new T.DataTexture(bytes,width,height);
          sky.generateMipmaps=true;
          sky.minFilter=T.LinearMipmapLinearFilter;
          sky.magFilter=T.LinearFilter;
          sky.needsUpdate=true;
          resolve({sky,seed});
        };
        worker.onmessageerror=reject;
        worker.onerror=reject;
        worker.postMessage(compact);
      });
    }catch(error){
      console.warn('Painting the meadow on the main thread',error);
    }finally{clearTimeout(timer);worker?.terminate()}
  }
  const canvas=document.createElement('canvas');
  const seed=night(canvas,compact);
  return {sky:new T.CanvasTexture(canvas),seed};
}

// Caller owns renderer, camera and timeline. One field can persist across visits.
export async function createField({compact=false,sites=[],torch=null}={}){
  const scene=new T.Scene(),time={value:0};
  let {sky,seed}=torch?{sky:new T.Texture(),seed:1967}:await backdrop(compact);
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  // Keep Canvas and worker pixel uploads in the same orientation.
  sky.flipY=false;
  const ambient={value:.63},radiance={value:1},flightTime={value:0};
  const env={};
  for(const key of ['moonPower','skyPower','fogDensity','grassPower','wind'])env[key]={value:1};
  for(const key of ['skyTint','moonTint','fogTint','grassTint','flyTint'])env[key]={value:new T.Vector3(1,1,1)};
  const mistTime={value:0};
  const dome=new T.Mesh(new T.SphereGeometry(90,48,32),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{...env,ambient,sky:{value:sky}},
    vertexShader:`varying vec3 ray;
    void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float ambient;uniform float skyPower;uniform vec3 skyTint;uniform sampler2D sky; varying vec3 ray;
    void main(){
      vec3 d=normalize(ray);
      vec2 uv=vec2(.5,.4140625)+vec2(atan(d.x,-d.z),asin(d.y))*vec2(.39,.78);
      vec3 rgb=texture2D(sky,vec2(uv.x,1.-uv.y)).rgb;
      float dust=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
      gl_FragColor=vec4(rgb*.72*sqrt(ambient)*skyPower*skyTint+.018*(dust-.5),1.);
    }`
  }));
  dome.renderOrder=-5;
  if(!torch)scene.add(dome);
  const land=(x,d)=>.13*Math.sin(.43*x+.21*d)+.082*Math.sin(.76*x-.38*d)+.28*Math.sin(d*.37)*Math.min(1,d/15);
  const ground=new T.PlaneGeometry(100,65,160,110).rotateX(-Math.PI/2).translate(0,0,-31);
  const g=ground.attributes.position;
  for(let i=0;i<g.count;i++)g.setY(i,land(g.getX(i),-g.getZ(i))-.035);
  const soil=new Float32Array(g.count*3);
  const dark=new T.Color(0x101916),mist=new T.Color(0x2b3833);
  for(let i=0;i<g.count;i++){
    dark.clone().lerp(mist,T.MathUtils.smoothstep(-g.getZ(i),7,38)).toArray(soil,i*3);
  }
  ground.setAttribute('color',new T.BufferAttribute(soil,3));
  if(torch)ground.setAttribute('contact',new T.Float32BufferAttribute(
    Float32Array.from({length:g.count},(_,i)=>torch.contact(g.getX(i),g.getZ(i))),1));
  const soilMaterial=torch?torch.surface(0x312d1e,true):new T.MeshBasicMaterial({vertexColors:true});
  scene.add(new T.Mesh(ground,soilMaterial));

  const flies=new T.BufferGeometry();
  const illumination=createFirelight(flies,flightTime,compact);
  Object.assign(illumination.uniforms,{...env,ambient,radiance});
  // Shared wind for grass blades and oat heads. Pack the blades into one static buffer.
  const grassMaterial=new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{time,...illumination.uniforms},
    vertexShader:`${sampleLight}
    attribute vec3 base,variation;
    varying vec3 hue;
    uniform float time;
    void main(){
      vec3 p=base;
      float t=position.x;
      float gust=smoothstep(.62,.99,sin(.43*time+.23*p.x+.15*p.z));
      float w=wind*(.09+.65*gust)*(sin(p.x*1.42+p.z*.65-time*.68)+.4*sin(p.z*2.3-p.x*3.2+time));
      float bend=variation.x+.108*w+.045;
      float width=.0018+.003*fract(variation.y*21.)-.00096*p.z;
      p.x+=position.y*width+t*t*variation.z*bend;
      p.y+=t*variation.z*(1.-.18*bend*bend);
      float silver=exp(-pow(abs(p.x+p.z*.10)*.42,2.));
      float light=smoothstep(.38,1.,variation.y)*(.72+.28*w);
      hue=mix(vec3(.036,.05,.047),vec3(.129,.162,.121),t*(.33+.65*variation.y));
      hue+=t*t*light*(vec3(.085,.096,.081)+silver*moonPower*moonTint*vec3(.155,.176,.168));
      hue+=position.z*(.21+.63*variation.y)*vec3(.27,.27,.17);
      hue*=.55+.45*smoothstep(1.,2.9,-p.z);
      hue+=.018*position.y*vec3(.61,1.,.87);
      hue*=.66+.34*smoothstep(.4,4.,-p.z);
      hue=mix(hue*.79*grassTint*grassPower,vec3(.163,.207,.192)*fogTint,min(1.,smoothstep(4.,37.,-p.z)*.91*fogDensity));
      // Sample the bent blade. Thin tips and seed heads transmit more light.
      float glow=firelight(p)*(.23+.77*t)*(.63+.58*variation.y+.24*position.z);
      glow*=.66+.34*smoothstep(1.,4.,-p.z);
      hue*=sqrt(ambient);
      hue+=vec3(.36,.31,.166)*flyTint*radiance*glow*(1.-smoothstep(7.,22.,-p.z)*.72);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
    fragmentShader:`varying vec3 hue;void main(){gl_FragColor=vec4(hue,1.);}`
  });
  if(torch)torch.grass(grassMaterial);
  function patch(profile,roots,variation,tile=false){
    if(torch&&!tile){
      // Reorder once into contiguous cells. Camera turns then cost only a
      // sphere test per cell; instanced buffers never move between frames.
      const bins=new Map();
      for(let i=0;i<roots.length;i+=3){
        const id=Math.floor(roots[i]/6)+16*Math.floor(roots[i+2]/6);
        if(!bins.has(id))bins.set(id,[]);
        bins.get(id).push(i);
      }
      for(const indices of bins.values()){
        const r=new Float32Array(indices.length*3),v=new Float32Array(r.length);
        indices.forEach((i,k)=>{
          for(let j=0;j<3;j++){r[3*k+j]=roots[i+j];v[3*k+j]=variation[i+j]}
        });
        patch(profile,r,v,true);
      }
      return;
    }
    const geo=new T.InstancedBufferGeometry(),v=[],idx=[];
    for(const [t,w,l] of profile){
      const n=v.length/3;
      // Both edges meet at the tip. End with one triangle per blade.
      v.push(t,-w,l);
      if(n)idx.push(n-2,n-1,n);
      if(w>0){
        v.push(t,w,l);
        if(n)idx.push(n,n-1,n+1);
      }
    }
    geo.setIndex(idx);
    geo.setAttribute('position',new T.Float32BufferAttribute(v,3));
    if(torch)geo.setAttribute('contact',new T.InstancedBufferAttribute(
      Float32Array.from({length:roots.length/3},(_,i)=>torch.contact(roots[i*3],roots[i*3+2])),1));
    geo.setAttribute('base',new T.InstancedBufferAttribute(roots,3));
    geo.setAttribute('variation',new T.InstancedBufferAttribute(variation,3));
    const grass=new T.Mesh(geo,grassMaterial);
    grass.frustumCulled=tile;
    if(tile){
      const box=new T.Box3().setFromBufferAttribute(geo.attributes.base);
      box.max.y+=1.4;
      geo.boundingSphere=box.getBoundingSphere(new T.Sphere());
      geo.boundingSphere.radius+=.85;
    }
    scene.add(grass);
  }
  function grasses(count,profile,oats){
    const roots=new Float32Array(count*3),variation=new Float32Array(count*3);
    let near=0;
    for(let n=0;n<count;n++){
      // The meadow is viewed from a fixed point. In torch mode cover the
      // entire walking area evenly, including the field behind the start.
      const d=torch?random()*31-4:1.04+random()**2*34;
      const x=torch?3+(random()-.5)*29:(random()-.5)*(d*2.92+1);
      const path=Math.exp(-((x-1.3*Math.sin(d*.39)-.2)**2)/2.8);
      const h=(.27+random()*.55+.075*Math.sin(x*2+d))*(1-.71*path);
      // Partition without changing the seed sequence or the density of the field.
      const i=oats||d<(torch?22:15)?near++:count-1-(n-near);
      roots[3*i]=x;roots[3*i+1]=land(x,d);roots[3*i+2]=-d;
      variation[3*i]=(random()-.5)*(oats?.48:.82);
      variation[3*i+1]=random();
      variation[3*i+2]=h*(oats?1.5:1);
    }
    patch(profile,roots.subarray(0,near*3),variation.subarray(0,near*3));
    // At the mist bank the wind still moves every tip, with a single triangle per stem.
    if(near<count)patch([[0,1.24,0],[1,0,0]],roots.subarray(near*3),variation.subarray(near*3));
  }
  grasses(compact?47000:89000,[[0,1,0],[.42,.77,0],[.76,.48,0],[1,0,0]],false);
  grasses(compact?1450:2800,[[0,.36,0],[.53,.25,0],[.864,.21,0],[.89,.9,1],[.915,.38,.4],[.934,.88,1],[.96,.57,.83],[1,0,.42]],true);
  const timber=torch?torch.surface(0x765441):new T.MeshStandardMaterial({color:0x453932,roughness:.96});
  const rails=[];
  function beam(a,b,w){
    const mesh=new T.Mesh(new T.BoxGeometry(w,w,a.distanceTo(b)),timber);
    mesh.position.lerpVectors(a,b,.5);mesh.lookAt(b);mesh.updateMatrix();
    rails.push(mesh.geometry.applyMatrix4(mesh.matrix));
  }
  const hemi=new T.HemisphereLight(0xbbc6c5,0x30352b,.77);if(!torch)scene.add(hemi);
  const moon=new T.DirectionalLight(0xd6ddd7,1.69);
  moon.position.set(2,2,-8);if(!torch)scene.add(moon);
  let prev;
  for(let i=0;i<11;i++){
    const x=-5.1-.21*i,d=8+i*2.1;
    const p=new T.Vector3(x,land(x,d)+1.41+random()*.26,-d);
    beam(new T.Vector3(x+.24*random(),-.4,-d),p,.146);
    if(prev)for(const y of [.23,.67]){
      if(i===4&&y<.3)continue;
      beam(prev.clone().add(new T.Vector3(.07,-y,0)),p.clone().add(new T.Vector3(.07,-y,0)),.093);
    }
    prev=p;
  }
  scene.add(new T.Mesh(mergeGeometries(rails),timber));
  // Low banks of drifting mist dissipate before reaching the viewer.
  const haze=new T.Mesh(new T.PlaneGeometry(88,3.8),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{...env,time:mistTime,ambient},
    vertexShader:`varying vec2 v;
    void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float time,ambient,fogDensity;uniform vec3 fogTint;
    void main(){
      float x=v.x*66.+.054*time;
      float a=v.y-.43+.06*sin(x)+.05*sin(x*3.+v.y*4.);
      gl_FragColor=vec4(vec3(.445,.493,.457)*fogTint,.105*fogDensity*ambient*exp(-23.*a*a)*(.58+.3*cos(.71*x)+.12*cos(2.*x)));
    }`
  }));
  haze.position.set(0,1.05,-19);
  if(!torch)scene.add(haze);
  const points=[];
  // Interleave free flights with paths passing close to the rides.
  for(let i=0;i<120;i++){
    if(i%2===0&&i<36&&sites.length){
      const [x,d]=sites[(i/2)%sites.length].slice(1,3);
      const offset=i<12?0:i<24?.56:-.56;
      points.push(x+offset,land(x,d)+.78+random()*.59,-d+.31+random()*.21);
      continue;
    }
    const d=2.4+random()**1.4*13;
    points.push((random()-.5)*d*1.83,.48+random()**2*.78,-d);
  }
  flies.setAttribute('position',new T.Float32BufferAttribute(points,3));
  const pixels={value:1};
  const lights=new T.Points(flies,new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,uniforms:{...env,time:flightTime,pixels,radiance},
    vertexShader:`uniform float time,pixels;
    varying float intensity;
    ${flight}
    void main(){
      vec4 f=firefly(position,time);
      vec3 p=f.xyz;
      intensity=f.w;
      vec4 mv=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp(pixels*(.017+.19/max(1.,-mv.z))*(.74+.46*intensity),3.,145.);
    }`,
    fragmentShader:`uniform float radiance;uniform vec3 flyTint; varying float intensity;
    void main(){
      float r=length(gl_PointCoord-.5)*2.;
      vec3 light=vec3(.65,.62,.444)*exp(-r*r*425.)+vec3(.78,.73,.48)*(.155*exp(-r*8.)+.032*exp(-r*r*6.));
      gl_FragColor=vec4(light*flyTint*sqrt(radiance),intensity*(1.-smoothstep(.8,1.,r)));
    }`
  }));
  if(!torch)scene.add(lights);
  let speed=1,drift=1,previous;
  return {scene,land,light:illumination.uniforms,
    tune(settings){
      const {count,glow:brightness,ambient:night,speed:rate}=settings;
      for(const key in env)env[key].value=settings[key];
      drift=settings.fogSpeed;
      haze.position.y=1.05*settings.fogHeight;
      haze.scale.y=settings.fogWidth;
      moon.color.set(0xd6ddd7);
      moon.color.multiply(new T.Color(...settings.moonTint));
      flies.setDrawRange(0,count);
      radiance.value=brightness;
      ambient.value=night;
      soilMaterial.color.setScalar(night);
      moon.intensity=1.69*night*settings.moonPower;
      hemi.intensity=.77*night;
      speed=rate;
    },
    update(seconds,camera,height,renderer){
    const dt=Math.min(.1,seconds-(previous??seconds));
    flightTime.value+=dt*speed;
    mistTime.value+=dt*drift;
    previous=seconds;
    time.value=seconds;pixels.value=height;dome.position.copy(camera.position);
    if(!torch)illumination.draw(renderer);
  },dispose(){
    illumination.dispose();sky.dispose();scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
  }};
}
