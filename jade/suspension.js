// Unit mass, pitch inertia about the axle midpoint. Each coil pulls only in tension.
export const axle=.81, height=1.43, anchor=1.64, top=1.59;
const gravity=1.62, k=18, length=Math.hypot(anchor-axle,top-height);
const relaxed=length-gravity*length/(4*k*(top-height));
export function initial(){
  return {x:0,y:height,a:0,vx:0,vy:0,w:0};
}
export function endpoint(r,s){
  return [r.x+s*axle*Math.cos(r.a),r.y+s*axle*Math.sin(r.a)];
}
export function push(r,x,strength=1){
  r.vy=Math.max(-.82,r.vy-.67*strength);
  r.w=Math.max(-.63,Math.min(.63,r.w-.43*x*strength));
}
export function step(r,dt){
  let fx=-.51*r.vx,fy=-gravity-.53*r.vy,torque=-.37*r.w;
  for(const s of [-1,1]){
    const [x,y]=endpoint(r,s);
    const dx=anchor*s-x,dy=top-y,d=Math.hypot(dx,dy);
    const vx=r.vx-r.w*(y-r.y),vy=r.vy+r.w*(x-r.x);
    const tension=2*Math.max(0,k*(d-relaxed)-.25*(vx*dx+vy*dy)/d);
    const f=tension/d;
    fx+=dx*f;
    fy+=dy*f;
    torque+=((x-r.x)*dy-(y-r.y)*dx)*f;
  }
  r.vx+=fx*dt;
  r.vy+=fy*dt;
  r.w+=torque/.76*dt;
  r.x+=r.vx*dt;
  r.y+=r.vy*dt;
  r.a+=r.w*dt;
  // Keep the tucked hooves above the ground during repeated pushes.
  const minY=height-.344+1.36*Math.abs(Math.sin(r.a));
  if(r.y<minY){r.y=minY;r.vy=Math.abs(r.vy)*.21;r.w*=.68;}
}
