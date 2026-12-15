import test from 'node:test';
import assert from 'node:assert/strict';
import { createRideState, kickRide, stepRide } from '../src/ride-physics.js';
import { createPonyHenge } from '../src/ponyhenge.js';
import { setupRides } from '../src/rides.js';

test('rocker head and tail pushes stay bounded and mirror each other', () => {
  const head = createRideState('rocker');
  const tail = createRideState('rocker');
  for (let i = 0; i < 12; i++) {
    kickRide(head, -1.2);
    kickRide(tail, 1.2);
  }
  assert.equal(head.angularVelocity, -.45);
  assert.equal(tail.angularVelocity, .45);
  for (let i = 0; i < 120 * 35; i++) {
    stepRide(head, 1 / 120);
    stepRide(tail, 1 / 120);
    assert.ok(Math.abs(head.tilt + tail.tilt) < 1e-8);
  }
  assert.ok(!head.active && !tail.active);
});

test('a push rises, returns, and settles at rest', () => {
  const state = createRideState();
  kickRide(state);
  let maximum = 0;
  let descended = false;
  for (let i = 0; i < 120 * 45; i++) {
    stepRide(state, 1 / 120);
    maximum = Math.max(maximum, state.lift);
    if (state.velocity < 0) descended = true;
  }
  assert.ok(maximum > 0.3 && maximum <= 0.85);
  assert.ok(descended);
  assert.deepEqual(state, createRideState());
});

test('repeated pushes stay bounded and finite', () => {
  const state = createRideState();
  for (let i = 0; i < 120 * 60; i++) {
    if (i % 6 === 0) kickRide(state);
    stepRide(state, 1 / 120);
    assert.ok(Number.isFinite(state.lift) && Number.isFinite(state.tilt));
    assert.ok(state.lift >= -0.16 && state.lift <= 0.85);
    assert.ok(Math.abs(state.tilt) <= 0.12);
  }
});

test('all 28 rides use the motion matching their support design', () => {
  // Canvas drawing is irrelevant to the scene graph and suspension contract.
  globalThis.document = { createElement: () => ({ getContext: () => ({ fillRect() {} }) }) };
  const henge = createPonyHenge(() => 0.6);
  assert.equal(henge.children.length, 28);
  for (const toy of henge.children) {
    const { body, state, springs } = toy.userData.ride;
    assert.equal(body.parent, toy);
    assert.ok(body.children.length > 10);
    if (state.type === 'rocker') assert.equal(toy.children.length, 1);
    else assert.ok(toy.children.length > 1);
    assert.equal(springs.length, state.type === 'spring' ? 4 : 0);
    for (const { mesh, original, weights } of springs) {
      assert.equal(mesh.parent, toy);
      assert.equal(original.length, weights.length * 3);
      assert.ok(weights.some(weight => weight < 0.1));
      assert.ok(weights.some(weight => weight > 0.9));
    }
    kickRide(state);
    stepRide(state, 1 / 120);
    if (state.type === 'spring') assert.ok(state.lift > 0);
    else { assert.equal(state.lift, 0); assert.ok(state.tilt > 0); }
    assert.ok(Math.abs(toy.position.y - 0.68) < 1e-10);
  }
  const counts = henge.children.reduce((result, toy) => {
    const type = toy.userData.ride.state.type;
    result[type] = (result[type] || 0) + 1;
    return result;
  }, {});
  assert.deepEqual(counts, { rocker: 9, pivot: 17, spring: 2 });
  assert.equal(henge.children[3].name, 'Carved chestnut wooden rocking horse');
  assert.notEqual(henge.children[0].userData.ride.state, henge.children[1].userData.ride.state);
  delete globalThis.document;
});

test('ride update deforms springs, keeps frames planted, and reset restores geometry', () => {
  const listeners = new Map();
  globalThis.document = {
    createElement: () => ({ getContext: () => ({ fillRect() {} }) }),
    querySelector: selector => ({ addEventListener: (event, callback) => listeners.set(selector, callback) }),
  };
  globalThis.window = { addEventListener() {} };
  const henge = createPonyHenge(() => 0.6);
  const canvas = { addEventListener() {} };
  const rides = setupRides({ henge, canvas });
  const toy = henge.children.at(-1);
  const { body, springs } = toy.userData.ride;
  const frame = toy.children.find(child => child !== body);
  const framePosition = frame.position.clone();
  listeners.get('#push-pony')();
  for (let i = 0; i < 60; i++) rides.update(1 / 60);
  assert.ok(body.position.y > 1.6);
  assert.ok(frame.position.equals(framePosition));
  for (const { mesh, original, weights } of springs) {
    const positions = mesh.geometry.attributes.position.array;
    assert.ok(positions.some((value, i) => Math.abs(value - original[i]) > 0.01));
    for (let i = 0; i < weights.length; i++) {
      if (weights[i] !== 0) continue;
      for (let axis = 0; axis < 3; axis++) assert.equal(positions[i * 3 + axis], original[i * 3 + axis]);
    }
  }
  listeners.get('#reset-rides')();
  assert.equal(body.position.y, 1.5);
  assert.equal(body.rotation.z, 0);
  for (const { mesh, original } of springs) assert.deepEqual(mesh.geometry.attributes.position.array, original);
  delete globalThis.document;
  delete globalThis.window;
});

test('rockers and rigid-frame rides rotate without a suspended bounce and settle', () => {
  for (const type of ['rocker', 'pivot']) {
    const state = createRideState(type);
    kickRide(state);
    let maxAngle = 0;
    let returned = false;
    for (let i = 0; i < 120 * 60; i++) {
      if (i < 1200 && i % 10 === 0) kickRide(state);
      stepRide(state, 1 / 120);
      assert.equal(state.lift, 0);
      assert.equal(state.velocity, 0);
      assert.ok(Math.abs(state.tilt) <= (type === 'rocker' ? 0.28 : 0.16));
      maxAngle = Math.max(maxAngle, state.tilt);
      if (state.tilt < 0) returned = true;
    }
    assert.ok(maxAngle > 0.1);
    assert.ok(returned);
    assert.deepEqual(state, createRideState(type));
  }
});

test('rocker runner stays on the ground as the entire assembly rolls and resets', () => {
  const listeners = new Map();
  globalThis.document = {
    createElement: () => ({ getContext: () => ({ fillRect() {} }) }),
    querySelector: selector => ({ addEventListener: (event, callback) => listeners.set(selector, callback) }),
  };
  globalThis.window = { addEventListener() {} };
  const henge = createPonyHenge(() => 0.6);
  const rides = setupRides({ henge, canvas: { addEventListener() {} } });
  const rocker = henge.children[3].userData.ride;
  const pivot = henge.children[1].userData.ride;
  kickRide(rocker.state);
  kickRide(pivot.state);
  for (let i = 0; i < 60; i++) rides.update(1 / 60);
  const angle = rocker.body.rotation.z;
  assert.ok(angle > 0.05);
  assert.ok(rocker.body.position.y > 0);
  // The runner's theoretical circular contact point remains at ground height.
  const localX = -rocker.radius * Math.sin(angle);
  const localY = rocker.radius * (1 - Math.cos(angle));
  const groundY = localX * Math.sin(angle) + localY * Math.cos(angle) + rocker.body.position.y;
  assert.ok(Math.abs(groundY) < 1e-10);
  assert.equal(pivot.body.position.y, 1.5);
  assert.ok(pivot.body.rotation.z > 0);
  listeners.get('#reset-rides')();
  assert.equal(rocker.body.position.x, 0);
  assert.equal(rocker.body.position.y, 0);
  assert.equal(rocker.body.rotation.z, 0);
  assert.equal(rocker.state.type, 'rocker');
  assert.equal(pivot.state.type, 'pivot');
  delete globalThis.document;
  delete globalThis.window;
});
