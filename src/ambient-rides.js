import { kickRide } from './ride-physics.js';

export function createAmbientRides(states, random = Math.random) {
  let remaining = 1 + random();
  let last = null;
  const reset = () => { remaining = 1 + random(); };
  return {
    reset,
    update(dt, enabled) {
      if (!enabled) return;
      remaining -= Math.min(Math.max(dt, 0), 0.1);
      if (remaining > 0) return;
      reset();
      const resting = states.filter(state => !state.active);
      const candidates = resting.filter(state => state !== last);
      const available = candidates.length ? candidates : resting;
      if (!available.length) return;
      const state = available[Math.floor(random() * available.length)];
      // Nudge the same physics used for direct input, at a gentler strength.
      kickRide(state, 0.45 + random() * 0.2);
      last = state;
    },
  };
}
