import test from 'node:test';
import assert from 'node:assert/strict';
import { createAmbientRides } from '../src/ambient-rides.js';
import { createRideState, kickRide } from '../src/ride-physics.js';

const advance = (ambient, seconds, enabled = true) => {
  for (let i = 0; i < seconds * 120; i++) ambient.update(1 / 120, enabled);
};

test('ambient nudges one resting pony gently, skipping an active ride', () => {
  const states = ['spring', 'rocker', 'pivot'].map(createRideState);
  kickRide(states[0]);
  const originalVelocity = states[0].velocity;
  const ambient = createAmbientRides(states, () => 0);
  advance(ambient, 0.5);
  assert.equal(states.filter(state => state.active).length, 1);
  advance(ambient, 0.6);
  assert.equal(states.filter(state => state.active).length, 2);
  assert.equal(states[0].velocity, originalVelocity);
  assert.equal(states[1].active, true);
  assert.ok(states[1].angularVelocity > 0 && states[1].angularVelocity < 0.24);
  kickRide(states[1]);
  assert.ok(states[1].angularVelocity > 0.24);
});

test('disabled ambience and reset leave time before the next nudge', () => {
  const state = createRideState();
  const ambient = createAmbientRides([state], () => 0);
  advance(ambient, 60, false);
  assert.equal(state.active, false);
  advance(ambient, 0.5);
  ambient.reset();
  advance(ambient, 0.5);
  assert.equal(state.active, false);
  advance(ambient, 0.6);
  assert.equal(state.active, true);
});

test('ambient avoids the previous pony and tolerates all rides being active', () => {
  const states = [createRideState(), createRideState()];
  const ambient = createAmbientRides(states, () => 0);
  advance(ambient, 1.1);
  assert.equal(states[0].active, true);
  Object.assign(states[0], createRideState());
  advance(ambient, 1.1);
  assert.equal(states[1].active, true);
  kickRide(states[0]);
  const snapshot = structuredClone(states);
  advance(ambient, 20);
  assert.deepEqual(states, snapshot);
});
