export function setupCameraReadout(camera, controls) {
  const position = document.querySelector('#camera-position');
  const target = document.querySelector('#camera-target');
  const distance = document.querySelector('#camera-distance');
  const zoom = document.querySelector('#camera-zoom');
  const fov = document.querySelector('#camera-fov');
  const copy = document.querySelector('#copy-view');
  const status = document.querySelector('#view-status');
  const fallback = document.querySelector('#view-copy-fallback');
  const initialDistance = camera.position.distanceTo(controls.target);
  const vector = value => value.toArray().map(number => number.toFixed(2)).join(', ');

  function update() {
    const currentDistance = camera.position.distanceTo(controls.target);
    position.textContent = vector(camera.position);
    target.textContent = vector(controls.target);
    distance.textContent = currentDistance.toFixed(2);
    zoom.textContent = `${(initialDistance / currentDistance).toFixed(2)}×`;
    fov.textContent = `${camera.fov.toFixed(1)}°`;
  }
  controls.addEventListener('change', update);
  update();
  copy.addEventListener('click', async () => {
    const rounded = value => Number(value.toFixed(5));
    const view = JSON.stringify({
      position: camera.position.toArray().map(rounded),
      target: controls.target.toArray().map(rounded),
      distance: rounded(camera.position.distanceTo(controls.target)),
      zoomRelativeToStart: rounded(initialDistance / camera.position.distanceTo(controls.target)),
      fov: camera.fov,
      zoom: camera.zoom,
      aspect: camera.aspect,
    }, null, 2);
    try {
      await navigator.clipboard.writeText(view);
      fallback.hidden = true;
      status.textContent = 'View copied.';
    } catch {
      fallback.hidden = false;
      fallback.value = view;
      fallback.focus();
      fallback.select();
      status.textContent = 'Select and copy the view below.';
    }
  });
}
