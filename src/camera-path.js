import {MathUtils,Spherical} from 'three';

const radians=MathUtils.degToRad;
const shortest=a=>Math.atan2(Math.sin(a),Math.cos(a));

// Compensate for the different site rotations so the standard views
// share a narrow heading range. After an orbit, choose the nearer cheek.
export function focusHeading(name,yaw,heading){
  const front=yaw+(name==='Valentine'?-1:1)*Math.PI/2;
  const side=shortest(heading-front)<0?-1:1;
  const angle={Confetti:24,Button:30,Bluebell:48,Chestnut:16,Valentine:9,Pearl:9}[name];
  const preferred=front+side*radians(90-angle);
  return heading+shortest(preferred-heading);
}

// Interpolate around the moving target. A small pullback keeps the horizon
// stable and gives the camera clearance without diving through the target.
export function orbitPath(start,end,span){
  const a=new Spherical().setFromVector3(start);
  const b=new Spherical().setFromVector3(end);
  const turn=shortest(b.theta-a.theta);
  const pullback=Math.min(2.4,span*.12);
  return (position,u)=>position.setFromSphericalCoords(
    MathUtils.lerp(a.radius,b.radius,u)+pullback*4*u*(1-u),
    MathUtils.lerp(a.phi,b.phi,u),a.theta+turn*u);
}
