import * as T from 'three';
import { lunarScene } from '../studio/lunar-scene.js';
import {projectShadows} from '../src/project-shadows.js';
import { createRideState, kickRide, stepRide } from '../src/ride-physics.js';
import {makeButton} from './model.js';
const {scene,camera,canvas,controls,renderer,home,sun,floor,stones}=lunarScene({
 direction:[.67,.38,1],targetHeight:1.38,distance:6.65,width:6.7,railSpacing:.726
});
renderer.shadowMap.enabled=sun.castShadow=false;
sun.position.set(4,6,4);
scene.environmentIntensity=.52;
const ride=createRideState('rocker'),push=document.querySelector('#push'),hint=document.querySelector('#hint');
const pony=new T.Group();
scene.add(pony);
const {shell,lag,pile}=await makeButton(pony);
const shadows=projectShadows(renderer,scene,sun,[{root:pony,pivot:pony}],floor,stones);
hint.textContent = 'Tap the head or tail to rock · Drag to orbit · Pinch or scroll to zoom';
push.disabled = false;
const ray = new T.Raycaster();
let press;
canvas.addEventListener('pointerdown', e => {
  press = e.isPrimary ? { x: e.clientX, y: e.clientY } : null;
});
canvas.addEventListener('pointercancel', () => { press = null; });
canvas.addEventListener('pointerup', e => {
  const start = press;
  press = null;
  if (!start || Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6) return;
  ray.setFromCamera(new T.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), camera);
  const hit = ray.intersectObject(shell, true)[0];
  if (hit) {
    const x=pony.worldToLocal(hit.point).x;
    kickRide(ride, (x < 0 ? 1 : -1) * Math.min(1.2, .65 + Math.abs(x) * .45));
  }
});
push.onclick = () => kickRide(ride, ride.angularVelocity > 0 ? 1.2 : -1.2);
document.querySelector('#reset').onclick = () => {
  Object.assign(ride, createRideState('rocker'));
  lag.value=0; home();
};

// The circular runners roll without slipping. Their curvature centre travels
// one arc length along the ground while the whole sculpture rotates below it.
const radius = 6; // matches R in sculpt.py
let last = 0;
renderer.setAnimationLoop(time => {
  let elapsed = Math.min(.1, (time - last) / 1000);
  last = time;
  while (elapsed > 0) {
    const dt = Math.min(elapsed, 1 / 120);
    stepRide(ride, dt);lag.value+=(-ride.angularVelocity*.21-lag.value)*dt*7;
    elapsed -= dt;
  }
  const a = ride.tilt;
  pony.rotation.z = a;
  pony.position.set(radius * (Math.sin(a) - a), radius * (1 - Math.cos(a)), 0);
  controls.update(); shadows(); pile.visible=camera.position.distanceTo(controls.target)<10;
  renderer.render(scene, camera);
});
