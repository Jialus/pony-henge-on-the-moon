import * as THREE from 'three';

export function setupLightControls(light) {
  const azimuth = document.querySelector('#light-azimuth');
  const elevation = document.querySelector('#light-elevation');
  const azimuthValue = document.querySelector('#light-azimuth-value');
  const elevationValue = document.querySelector('#light-elevation-value');
  const initialPosition = light.position.clone();
  const offset = light.position.clone().sub(light.target.position);
  const radius = offset.length();
  const initialAzimuth = (THREE.MathUtils.radToDeg(Math.atan2(offset.x, offset.z)) + 360) % 360;
  const initialElevation = THREE.MathUtils.radToDeg(Math.asin(offset.y / radius));

  function display() {
    azimuthValue.value = `${Math.round(Number(azimuth.value))}°`;
    elevationValue.value = `${Math.round(Number(elevation.value))}°`;
  }
  function update() {
    const a = THREE.MathUtils.degToRad(Number(azimuth.value));
    const e = THREE.MathUtils.degToRad(Number(elevation.value));
    light.position.set(
      radius * Math.cos(e) * Math.sin(a),
      radius * Math.sin(e),
      radius * Math.cos(e) * Math.cos(a),
    ).add(light.target.position);
    display();
  }
  function reset() {
    azimuth.value = initialAzimuth;
    elevation.value = initialElevation;
    light.position.copy(initialPosition);
    display();
  }
  azimuth.addEventListener('input', update);
  elevation.addEventListener('input', update);
  document.querySelector('#reset-light').addEventListener('click', reset);
  reset();
}
