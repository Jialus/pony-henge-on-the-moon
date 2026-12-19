import * as T from 'three';

// Project screen travel onto the ride's local horizontal axis. Pulling the
// same way from opposite sides should still follow the hand on screen.
export function grab(ride,root,point,camera,distance){
  const x=T.MathUtils.clamp(root.worldToLocal(point.clone()).x,-1,1);
  const right=new T.Vector3(1,0,0).applyQuaternion(camera.quaternion);
  const axis=new T.Vector3(1,0,0).applyQuaternion(root.quaternion);
  const scale=2*distance*Math.tan(camera.fov*Math.PI/360)/(innerHeight*root.scale.x);
  const projection=right.dot(axis);
  let dragged=false;
  return {
    move(dx,dy){
      if(!dragged&&Math.hypot(dx,dy)<7)return;
      dragged=true;
      ride.pull(x,-dy*scale,dx*scale*projection);
    },
    end(cancel=false){
      if(dragged)ride.release();
      else if(!cancel)ride.kick(x,Math.min(1.2,.65+.45*Math.abs(x)));
    }
  };
}
