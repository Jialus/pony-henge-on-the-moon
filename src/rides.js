import * as THREE from 'three';
import { createAmbientRides } from './ambient-rides.js';
import { createRideState, kickRide, stepRide } from './ride-physics.js';

export function setupRides({ henge, terrain, camera, canvas }) {
  const rides = henge.children.map(toy => ({ toy, ...toy.userData.ride }));
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const originalPoint = new THREE.Vector3();
  const movedPoint = new THREE.Vector3();
  const status = document.querySelector('#ride-status');
  let selected = rides.at(-1);
  let gesture = null;
  const pointers = new Set();
  let accumulator = 0;
  const step = 1 / 120;
  const ambientToggle = document.querySelector('#ambient-rides');
  const ambient = createAmbientRides(rides.map(ride => ride.state));
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  ambientToggle.checked = !reducedMotion?.matches;
  ambientToggle.addEventListener('change', () => ambient.reset());
  reducedMotion?.addEventListener('change', event => {
    if (event.matches) ambientToggle.checked = false;
    ambient.reset();
  });

  function pick(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
    camera.updateMatrixWorld();
    henge.updateMatrixWorld(true);
    raycaster.setFromCamera(pointer, camera);
    // Terrain participates so a hidden pony cannot be activated through a hill.
    const hit = raycaster.intersectObjects([terrain, henge], true)[0];
    if (!hit || hit.object === terrain) return null;
    let object = hit.object;
    while (object && object.parent !== henge) object = object.parent;
    return rides.find(ride => ride.toy === object) ?? null;
  }
  function activate(ride) {
    selected = ride;
    kickRide(ride.state);
    ambient.reset();
    status.textContent = `${ride.toy.name || 'Vintage pony'} is ${ride.state.type === 'rocker' ? 'rocking' : ride.state.type === 'pivot' ? 'swinging' : 'bouncing'}. Tap again for another push.`;
  }
  canvas.addEventListener('pointerdown', event => {
    pointers.add(event.pointerId);
    if (pointers.size > 1 || event.button !== 0) {
      gesture = null;
      return;
    }
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, started: performance.now(), ride: pick(event) };
  });
  canvas.addEventListener('pointermove', event => {
    if (gesture && Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) > 6) gesture = null;
    if (!pointers.size && event.pointerType !== 'touch') canvas.style.cursor = pick(event) ? 'pointer' : 'grab';
  });
  window.addEventListener('pointerup', event => {
    const down = gesture;
    gesture = null;
    pointers.delete(event.pointerId);
    if (down && down.id === event.pointerId && performance.now() - down.started < 700
      && Math.hypot(event.clientX - down.x, event.clientY - down.y) <= 6
      && down.ride && pick(event) === down.ride) activate(down.ride);
  });
  window.addEventListener('pointercancel', event => {
    pointers.delete(event.pointerId);
    gesture = null;
  });
  window.addEventListener('blur', () => {
    pointers.clear();
    gesture = null;
    accumulator = 0;
  });
  document.querySelector('#push-pony').addEventListener('click', () => activate(selected));
  document.querySelector('#reset-rides').addEventListener('click', () => {
    for (const ride of rides) Object.assign(ride.state, createRideState(ride.state.type));
    accumulator = 0;
    ambient.reset();
    applyPoses();
    status.textContent = 'All ponies settled. Choose a pony for another ride.';
  });

  function applyPoses() {
    for (const ride of rides) {
      const { body, state, springs } = ride;
      if (state.lift === (ride.lastLift ?? 0) && state.tilt === (ride.lastTilt ?? 0)) continue;
      ride.lastLift = state.lift;
      ride.lastTilt = state.tilt;
      if (state.type === 'rocker') {
        // Roll the circular runners without slipping; both horse and base move.
        body.position.x = ride.radius * (Math.sin(state.tilt) - state.tilt);
        body.position.y = ride.radius * (1 - Math.cos(state.tilt));
        body.rotation.z = state.tilt;
        continue;
      }
      body.position.y = 1.5 + state.lift;
      body.rotation.z = state.tilt;
      body.updateMatrix();
      for (const { mesh, original, weights } of springs) {
        const attribute = mesh.geometry.attributes.position;
        for (let i = 0; i < attribute.count; i++) {
          originalPoint.fromArray(original, i * 3);
          // Apply the body's pivot transform progressively toward the moving end.
          movedPoint.copy(originalPoint);
          movedPoint.y -= 1.5;
          movedPoint.applyMatrix4(body.matrix);
          originalPoint.lerp(movedPoint, weights[i]);
          attribute.setXYZ(i, originalPoint.x, originalPoint.y, originalPoint.z);
        }
        attribute.needsUpdate = true;
        mesh.geometry.computeVertexNormals();
      }
    }
  }
  return {
    update(dt) {
      if (document.hidden) { accumulator = 0; return; }
      ambient.update(dt, ambientToggle.checked);
      // Discard long pauses rather than advancing an unseen ride after tab switches.
      accumulator += Math.min(Math.max(dt, 0), 0.1);
      while (accumulator >= step) {
        for (const { state } of rides) stepRide(state, step);
        accumulator -= step;
      }
      applyPoses();
    },
  };
}
