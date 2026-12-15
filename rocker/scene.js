import { Raycaster, Vector2 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { lunarScene } from '../studio/lunar-scene.js';
import { createRideState, kickRide, stepRide } from '../src/ride-physics.js';
import modelURL from './chestnut.glb?url';

const { scene, camera, canvas, controls, renderer, home, sun } = lunarScene({
  direction: [.4, .20, 1], targetHeight: 1.43, distance: 6.83, width: 7.75,
  railSpacing: .793, contactLength: .32,
});
camera.near = .35; // resolve the thin paint layers even at portrait viewing distances
camera.updateProjectionMatrix();
sun.position.set(-3, 5, 4.8);
scene.environmentIntensity = .36;
const push = document.querySelector('#push');
const hint = document.querySelector('#hint');
const ride = createRideState('rocker');
const { scene: pony } = await new GLTFLoader().loadAsync(modelURL).catch(error => {
  hint.textContent = 'Could not load Chestnut. Reload to retry.';
  throw error;
});

pony.traverse(part => {
  if (!part.isMesh) return;
  const material = part.material;
  part.castShadow = part.receiveShadow = true;
  if (material.map) {
    // Use the colour variation as subtle relief in place of the exported normals.
    material.normalMap = null;
    material.clearcoat = material.name === 'Worn pine' ? .06 : .20;
    material.roughness = material.name === 'Worn pine' ? .55 : .36;
    material.envMapIntensity = .7;
    material.map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    material.bumpMap = material.map;
    material.bumpScale = material.name === 'Worn pine' ? .00085 : .00035;
  }
});
scene.add(pony);
hint.textContent = 'Tap the head or tail to rock · Drag to orbit · Pinch or scroll to zoom';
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
  home();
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
    stepRide(ride, dt);
    elapsed -= dt;
  }
  const a = ride.tilt;
  pony.rotation.z = a;
  pony.position.set(radius * (Math.sin(a) - a), radius * (1 - Math.cos(a)), 0);
  controls.update();
  renderer.render(scene, camera);
});
