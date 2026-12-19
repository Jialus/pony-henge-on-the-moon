// Loaded rides, in the same model coordinates as the gallery. The inertias,
// spring rates and losses are tuned estimates, not measured toy specifications.
export const gravity=9.81;
const profiles={
  Chestnut:{radius:6,center:1.32,inertia:1.26,drag:1.71,friction:.048,limit:.25,kick:.72},
  Valentine:{radius:3.83,center:1.19,inertia:.87,drag:1.43,friction:.025,limit:.28,kick:.66},
  Button:{radius:6,center:1.13,inertia:.86,drag:2.35,friction:.036,limit:.195,kick:.62},
  Bluebell:{height:1.5,arm:.748,span:1.032,sag:.106,depth:.26,rate:134,drag:3.1,inertia:.84,kick:1.63,drop:.21},
  Pearl:{height:1.43,arm:.81,span:.83,sag:.16,depth:0,rate:63,drag:2.48,inertia:1.02,kick:1.24,drop:.27},
  Confetti:{height:1.43,arm:.81,span:.83,sag:.16,depth:0,rate:86,drag:3.24,inertia:.88,kick:1.39,drop:.24}
};
const clamp=(x,max)=>Math.max(-max,Math.min(max,x));

export function earthRide(name){
  const p=profiles[name];
  const spring=!!p.arm;
  // Bluebell's horizontal coils need a little static sag to carry weight.
  const rest=(p.height||0)-(name==='Bluebell'?p.sag:0);
  const state={x:0,y:rest,a:0,vx:0,vy:0,w:0,gravity};
  const length=spring?Math.hypot(p.span,p.depth,p.sag):0;
  // Four preloaded coils balance the weight at rest. Normalized by mass.
  const natural=spring?length*(1-gravity/(4*p.rate*p.sag)):0;
  let active=false,held=false,targetY=0,targetA=0;
  function kick(x,power){
    active=true;
    const lever=clamp(x,1);
    if(spring){
      state.vy=clamp(state.vy-p.kick*power,2.35);
      state.w=clamp(state.w-p.kick*lever*power*.65/p.inertia,1.32);
    }else{
      const arm=Math.sign(lever||1)*(.38+.62*Math.abs(lever));
      state.w=clamp(state.w-p.kick*power*arm,1.17);
    }
  }
  // Compliant grab. Releasing leaves the current momentum untouched.
  function pull(x,up,side){
    held=active=true;
    targetY=clamp(up,.21);
    targetA=clamp((spring?.45:1)*x*up-.65*side,spring?.139:p.limit*.93);
  }
  function tick(dt){
    if(!active)return;
    const r=state,s=Math.sin(r.a),c=Math.cos(r.a);
    let angular;
    if(spring){
      let vertical=-gravity-p.drag*r.vy,torque=0;
      for(const sign of [-1,1]){
        const arm=sign*p.arm;
        const dx=sign*p.span+arm*(1-c),dy=p.sag+rest-r.y-arm*s;
        const d=Math.hypot(dx,dy,p.depth);
        const tension=2*p.rate*Math.max(0,d-natural)/d;
        vertical+=tension*dy;
        torque+=arm*tension*(c*dy-s*dx);
      }
      if(held)vertical+=350*(targetY+rest-r.y)-25*r.vy;
      r.vy=clamp(r.vy+vertical*dt,2.6);
      r.y+=r.vy*dt;
      angular=torque/p.inertia-p.drag*r.w;
    }else{
      // Roll without slipping. The contact point moves under the runner.
      const offset=p.radius-p.center;
      const inertia=p.inertia+p.center**2+2*p.radius*offset*(1-c);
      angular=-offset*s*(gravity+p.radius*r.w*r.w)/inertia
        -p.drag*r.w-p.friction*Math.tanh(30*r.w);
    }
    if(held)angular+=195*(targetA-r.a)-19*r.w;
    r.w=clamp(r.w+angular*dt,1.65);
    r.a+=r.w*dt;
    const limit=p.limit||.156;
    if(Math.abs(r.a)>limit){r.a=clamp(r.a,limit);r.w*=-.12}
    if(spring){
      const floor=rest-p.drop+1.28*Math.abs(Math.sin(r.a));
      if(r.y<floor){r.y=floor;r.vy=Math.abs(r.vy)*.13}
      if(r.y>rest+.28){r.y=rest+.28;r.vy=-Math.abs(r.vy)*.13}
    }else{
      r.x=p.radius*(Math.sin(r.a)-r.a);
      r.y=p.radius*(1-Math.cos(r.a));
    }
    if(!held&&Math.abs(r.vy)+Math.abs(r.w)+5*(Math.abs(r.y-rest)+Math.abs(r.a))<.003){
      r.x=r.a=r.vy=r.w=0;
      r.y=rest;
      active=false;
    }
  }
  return {state,kick,pull,tick,release(){held=false},get active(){return active}};
}
