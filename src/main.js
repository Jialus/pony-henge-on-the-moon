import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import './style.css';
import { createPonyHenge } from './ponyhenge.js';
import { setupRides } from './rides.js';
import { setupLightControls } from './light-controls.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color('#020308');
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 2000);
camera.position.set(-34.97744, 10.91738, -15.65708);
const renderer = new THREE.WebGLRenderer({ canvas: document.querySelector('#scene'), antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.target.set(0, 6, -17);
controls.minDistance = 10;
controls.maxDistance = 110;
controls.maxPolarAngle = Math.PI * 0.46;
controls.enablePan = false;
scene.add(new THREE.AmbientLight('#b5bfd5', 0.32));
const sunlight = new THREE.DirectionalLight('#fff3df', 3.2);
sunlight.position.set(-90, 48, -65);
sunlight.castShadow = true;
sunlight.shadow.mapSize.set(2048, 2048);
sunlight.shadow.camera.left = -38;
sunlight.shadow.camera.right = 38;
sunlight.shadow.camera.top = 38;
sunlight.shadow.camera.bottom = -38;
sunlight.shadow.camera.near = 1;
sunlight.shadow.camera.far = 180;
// Moderate filtering avoids noisy wide kernels; bias keeps shadows grounded.
sunlight.shadow.radius = 3;
sunlight.shadow.intensity = 0.85;
sunlight.shadow.bias = -0.00015;
sunlight.shadow.normalBias = 0.025;
sunlight.target.position.set(0, 0, -17);
scene.add(sunlight, sunlight.target);
setupLightControls(sunlight);

// A fixed seed keeps the same landscape on every visit.
let seed = 1729;
function random() {
  seed = (1664525 * seed + 1013904223) >>> 0;
  return seed / 4294967296;
}
const craters = Array.from({ length: 65 }, () => ({
  x: (random() - 0.5) * 430,
  z: (random() - 0.5) * 430,
  radius: 4 + random() * 15,
}));
craters.push({ x: -9, z: -17, radius: 19 });
function heightAt(x, z) {
  let height = 3 * Math.sin(x * 0.034 + 0.6) * Math.cos(z * 0.029)
    + 2.5 * Math.sin(z * 0.055 + x * 0.017)
    + 0.7 * Math.sin(x * 0.16) * Math.cos(z * 0.14);
  // Broad ridges frame the horizon without hiding the crater basin.
  height += 15 * Math.exp(-(((z + 100) / 28) ** 2)) * (0.6 + 0.4 * Math.sin(x * 0.045));
  height += 10 * Math.exp(-(((x - 100) / 30) ** 2)) * (0.7 + 0.3 * Math.cos(z * 0.06));
  for (const crater of craters) {
    const distance = Math.hypot(x - crater.x, z - crater.z) / crater.radius;
    if (distance > 1.7) continue;
    height -= crater.radius * 0.23 * Math.exp(-(distance ** 4) * 3.5);
    height += crater.radius * 0.1 * Math.exp(-(((distance - 1) / 0.17) ** 2));
  }
  // A level clearing seats the toy circle while preserving the surrounding hills.
  const clearing = THREE.MathUtils.smoothstep(Math.hypot(x, z + 17), 24, 37);
  return THREE.MathUtils.lerp(0.6, height, clearing);
}
const terrainGeometry = new THREE.PlaneGeometry(520, 520, 340, 340);
terrainGeometry.rotateX(-Math.PI / 2);
const positions = terrainGeometry.attributes.position;
const colors = new Float32Array(positions.count * 3);
const color = new THREE.Color();
for (let i = 0; i < positions.count; i++) {
  const x = positions.getX(i);
  const z = positions.getZ(i);
  positions.setY(i, heightAt(x, z));
  const shade = 0.32 + random() * 0.1 + Math.sin(x * 1.7 + z * 2.9) * 0.025;
  color.setRGB(shade, shade * 0.98, shade * 0.96);
  color.toArray(colors, i * 3);
}
terrainGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
terrainGeometry.computeVertexNormals();
const terrain = new THREE.Mesh(terrainGeometry, new THREE.MeshStandardMaterial({
  vertexColors: true, roughness: 1, metalness: 0,
}));
terrain.receiveShadow = true;
scene.add(terrain);
const henge = createPonyHenge(heightAt);
scene.add(henge);
const rides = setupRides({ henge, terrain, camera, canvas: renderer.domElement });

// Small irregular rocks give the foreground a sense of scale.
const rockGeometry = new THREE.IcosahedronGeometry(1, 0);
const rockMaterial = new THREE.MeshStandardMaterial({ color: '#777570', roughness: 1 });
const rocks = new THREE.InstancedMesh(rockGeometry, rockMaterial, 450);
const transform = new THREE.Object3D();
for (let i = 0; i < rocks.count; i++) {
  const x = (random() - 0.5) * 230;
  const z = (random() - 0.5) * 230;
  if (Math.hypot(x, z + 17) < 23) {
    transform.scale.setScalar(0);
    transform.updateMatrix();
    rocks.setMatrixAt(i, transform.matrix);
    continue;
  }
  const size = 0.15 + random() ** 3 * 1.4;
  transform.position.set(x, heightAt(x, z) + size * 0.25, z);
  transform.rotation.set(random() * Math.PI, random() * Math.PI, random() * Math.PI);
  transform.scale.set(size, size * 0.65, size * 1.2);
  transform.updateMatrix();
  rocks.setMatrixAt(i, transform.matrix);
}
scene.add(rocks);

const starPositions = new Float32Array(5500 * 3);
for (let i = 0; i < 5500; i++) {
  const azimuth = random() * Math.PI * 2;
  const y = random() * 2 - 1;
  const radial = Math.sqrt(1 - y * y);
  starPositions.set([Math.cos(azimuth) * radial * 850, y * 850, Math.sin(azimuth) * radial * 850], i * 3);
}
const starGeometry = new THREE.BufferGeometry();
starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
scene.add(new THREE.Points(starGeometry, new THREE.PointsMaterial({
  color: '#e0e7ff', size: 1.3, sizeAttenuation: true, toneMapped: false,
})));

window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
});
let previousTime;
renderer.setAnimationLoop(time => {
  const dt = previousTime === undefined ? 0 : (time - previousTime) / 1000;
  previousTime = time;
  rides.update(dt);
  controls.update();
  renderer.render(scene, camera);
});
