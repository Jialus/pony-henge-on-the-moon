import { finish } from './surface.js';
import { Raycaster, Vector2 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { lunarScene } from '../studio/lunar-scene.js';
import { createRideState, kickRide, stepRide } from '../src/ride-physics.js';
import modelURL from './valentine.glb?url';

const { scene, camera, canvas, controls, renderer, home, sun } = lunarScene({
  direction: [.128, .46, 1], targetHeight: 1.42, distance: 6.87, width: 8.04,
  railSpacing: .609, contactLength: .32,
});
camera.near = .35; // resolve the thin paint layers even at portrait viewing distances
camera.updateProjectionMatrix();
sun.position.set(-4.1, 7, 1.68);
scene.environmentIntensity = .36;
const push = document.querySelector('#push');
const hint = document.querySelector('#hint');
const ride = createRideState('rocker');
const { scene: pony } = await new GLTFLoader().loadAsync(modelURL).catch(error => {
  hint.textContent = 'Could not load Valentine. Reload to retry.';
  throw error;
});

pony.traverse(part => {
  if (!part.isMesh) return;
  const material = part.material;
  part.castShadow = part.receiveShadow = true;
  finish(material, part);
});
scene.add(pony);
const detail = new URLSearchParams(location.search);
if (detail.has('paint')) {
  controls.minDistance = .51;
  controls.target.set(.123,.666,.654);
  camera.position.set(.04,.094,1).normalize()
    .multiplyScalar(Math.max(1.35,1.36/camera.aspect)).add(controls.target);
  controls.update();
} else if (detail.has('trim')) {
  controls.minDistance = .48;
  controls.target.set(.12,1.367,.775);
  camera.position.set(-.04,.27,1).normalize()
    .multiplyScalar(Math.max(.79,.78/camera.aspect)).add(controls.target);
  controls.update();
} else if (detail.has('seat') || detail.has('step')) {
  const seat = detail.has('seat');
  controls.minDistance = .6;
  controls.target.set(...(seat ? [.12,1.47,.46] : [-.424,.34,.82]));
  camera.position.set(...(seat ? [.12,.86,1] : [.59,.38,1])).normalize()
    .multiplyScalar(Math.max(seat ? 1.82 : 1.14,(seat ? 1.46 : .76)/camera.aspect)).add(controls.target);
  controls.update();
} else if (detail.has('face')) {
  controls.minDistance = .62;
  controls.target.set(-1.54, 2.31, .145);
  camera.position.set(.09, .19, 1).normalize()
    .multiplyScalar(Math.max(1.58, 1.12 / camera.aspect)).add(controls.target);
  controls.update();
}
hint.textContent = 'Tap either end to rock · Drag to orbit · Pinch or scroll to zoom';
push.disabled = false;
const ray = new Raycaster();
let press;
canvas.addEventListener('pointerdown', e => {
  press = e.isPrimary ? { x: e.clientX, y: e.clientY } : null;
});
canvas.addEventListener('pointercancel', () => { press = null; });
canvas.addEventListener('pointerup', e => {
  const start = press;
  press = null;
  if (!start || Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6) return;
  ray.setFromCamera(new Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), camera);
  const hit = ray.intersectObject(pony, true)[0];
  if (hit) {
    const x = pony.worldToLocal(hit.point).x;
    kickRide(ride, (x < 0 ? 1 : -1) * Math.min(1.2, .65 + Math.abs(x) * .45));
  }
});
push.onclick = () => kickRide(ride, ride.angularVelocity > 0 ? 1.2 : -1.2);
document.querySelector('#reset').onclick = () => {
  Object.assign(ride, createRideState('rocker'));
  controls.target.set(0, 1.42, 0);
  controls.minDistance = 3;
  home();
};

// The circular runners roll without slipping. Their curvature centre travels
// one arc length along the ground while the whole sculpture rotates below it.
const radius = 3.83; // matches R in sculpt.py
let last = 0;
renderer.setAnimationLoop(time => {
  let elapsed = Math.min(.1, (time - last) / 1000);
  last = time;
  while (elapsed > 0) {
    const dt = Math.min(elapsed, 1 / 120);
    stepRide(ride, dt);
    elapsed -= dt;
  }
  const a = ride.tilt;
  pony.rotation.z = a;
  pony.position.set(radius * (Math.sin(a) - a), radius * (1 - Math.cos(a)), 0);
  controls.update();
  renderer.render(scene, camera);
});
