import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

test('both Valentine runners touch the ground throughout the rocking arc', async () => {
  const data = await readFile(new URL('../valentine/valentine.glb', import.meta.url));
  // Geometry-only test. Embedded images require a browser decoder.
  const loader = new GLTFLoader();
  loader.register(() => ({ name: 'geometryOnly', loadTexture: async () => null }));
  const { scene } = await loader.parseAsync(
    data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), '');
  const runners = [];
  scene.updateMatrixWorld();
  scene.traverse(mesh => {
    if (mesh.isMesh && mesh.name.startsWith('Cradle')) {
      runners.push(mesh.geometry.clone().applyMatrix4(mesh.matrixWorld).attributes.position);
    }
  });
  assert.equal(runners.length, 2);
  for (const points of runners) {
    for (let step = -28; step <= 28; step++) {
      const sin = Math.sin(step / 100), cos = Math.cos(step / 100);
      let low = Infinity;
      for (let i = 0; i < points.count; i++) {
        low = Math.min(low, points.getX(i) * sin + points.getY(i) * cos);
      }
      const gap = low + 3.83 * (1 - cos);
      assert.ok(Math.abs(gap) < .003, `gap ${gap} at ${step / 100} radians`);
    }
  }
});
