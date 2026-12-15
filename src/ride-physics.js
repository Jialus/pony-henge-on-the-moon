// A deliberately soft suspension around its loaded equilibrium, in model units.
// Fixed steps keep the damped spring consistent across display refresh rates.
export function createRideState(type = 'spring') {
  return { type, lift: 0, velocity: 0, tilt: 0, angularVelocity: 0, active: false };
}
export function kickRide(state, strength = 1) {
  if (state.type !== 'spring') {
    state.angularVelocity = Math.max(-0.45, Math.min(state.angularVelocity + 0.24 * strength, 0.45));
    state.active = true;
    return;
  }
  state.velocity = Math.min(Math.max(state.velocity, 0) + 0.85 * strength, 1.25);
  state.angularVelocity = Math.min(state.angularVelocity + 0.22 * strength, 0.4);
  state.active = true;
}
export function stepRide(state, dt) {
  if (!state.active) return;
  if (state.type !== 'spring') {
    // Rockers return under lunar gravity; rigid stands rotate about a hinge.
    const stiffness = state.type === 'rocker' ? 1.1 : 2.2;
    const limit = state.type === 'rocker' ? 0.28 : 0.16;
    state.angularVelocity += (-stiffness * Math.sin(state.tilt) - 0.48 * state.angularVelocity) * dt;
    state.tilt += state.angularVelocity * dt;
    if (Math.abs(state.tilt) > limit) {
      state.tilt = Math.sign(state.tilt) * limit;
      state.angularVelocity *= -0.25;
    }
    if (Math.abs(state.tilt) + Math.abs(state.angularVelocity) < 0.002) Object.assign(state, createRideState(state.type));
    return;
  }
  state.velocity += (-2.1 * state.lift - 0.65 * state.velocity) * dt;
  state.lift += state.velocity * dt;
  // Suspension stops protect the frame and hooves from interpenetration.
  if (state.lift < -0.16) {
    state.lift = -0.16;
    state.velocity = Math.abs(state.velocity) * 0.32;
  } else if (state.lift > 0.85) {
    state.lift = 0.85;
    state.velocity = -Math.abs(state.velocity) * 0.32;
  }
  state.angularVelocity += (-3.2 * state.tilt - 0.8 * state.angularVelocity) * dt;
  state.tilt += state.angularVelocity * dt;
  state.tilt = Math.max(-0.12, Math.min(0.12, state.tilt));
  if (Math.abs(state.lift) + Math.abs(state.velocity) + Math.abs(state.tilt) + Math.abs(state.angularVelocity) < 0.002) {
    Object.assign(state, createRideState());
  }
}
