import * as THREE from 'three';
import { createRideState } from './ride-physics.js';

// Handmade toy silhouettes: rounded wooden bodies, bent legs, and tubular stands.
export function createPonyHenge(heightAt) {
  const henge = new THREE.Group();
  let seed = 613;
  const random = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296);
  const sphere = new THREE.SphereGeometry(1, 16, 12);
  const dark = new THREE.MeshStandardMaterial({ color: '#282321', roughness: 0.85 });
  const leather = new THREE.MeshStandardMaterial({ color: '#60372e', roughness: 0.9 });
  const brass = new THREE.MeshStandardMaterial({ color: '#b09a64', metalness: 0.5, roughness: 0.65 });
  function paint(hex) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = hex;
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 550; i++) {
      ctx.fillStyle = i % 3 ? 'rgba(66,45,32,0.16)' : 'rgba(236,220,185,0.45)';
      ctx.fillRect(random() * 128, random() * 128, 1 + random() * 4, 1 + random() * 2);
    }
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map, roughness: 0.86 });
  }
  const paints = ['#d6c7a5', '#b2794e', '#b8b9af', '#c5a061', '#8d5540', '#d3c9ba'].map(paint);
  const frames = ['#8a493e', '#798e87', '#a18b55', '#777e82'].map(paint);
  function oval(parent, material, position, scale, tilt = 0) {
    const mesh = new THREE.Mesh(sphere, material);
    mesh.position.set(...position);
    mesh.scale.set(...scale);
    mesh.rotation.z = tilt;
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function rod(parent, a, b, radius, material) {
    const start = new THREE.Vector3(...a);
    const end = new THREE.Vector3(...b);
    const delta = end.clone().sub(start);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, delta.length(), 8), material);
    mesh.position.copy(start.add(end).multiplyScalar(0.5));
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
    mesh.castShadow = true;
    parent.add(mesh);
  }
  function separateBody(group, type = 'spring') {
    const body = new THREE.Group();
    body.position.y = 1.5;
    for (const child of [...group.children]) {
      group.remove(child);
      child.position.y -= 1.5;
      body.add(child);
    }
    group.add(body);
    group.userData.ride = { body, state: createRideState(type), springs: [] };
  }
  function flexibleSpring(group, start, end) {
    const mesh = group.children.at(-1);
    mesh.updateMatrix();
    mesh.geometry.applyMatrix4(mesh.matrix);
    mesh.position.set(0, 0, 0);
    mesh.quaternion.identity();
    mesh.scale.set(1, 1, 1);
    const attribute = mesh.geometry.attributes.position;
    const original = attribute.array.slice();
    const axis = end.clone().sub(start);
    const lengthSquared = axis.lengthSq();
    const weights = new Float32Array(attribute.count);
    const point = new THREE.Vector3();
    for (let i = 0; i < attribute.count; i++) {
      point.fromBufferAttribute(attribute, i);
      weights[i] = THREE.MathUtils.clamp(point.sub(start).dot(axis) / lengthSquared, 0, 1);
    }
    group.userData.ride.springs.push({ mesh, original, weights });
    // Animated vertices can extend beyond the rest bounding sphere.
    mesh.frustumCulled = false;
  }
  function makeRocker(group, radius) {
    const body = new THREE.Group();
    for (const child of [...group.children]) body.add(child);
    group.add(body);
    group.userData.ride = { body, radius, state: createRideState('rocker'), springs: [] };
  }
  function pony(index) {
    const group = new THREE.Group();
    const coat = paints[index % paints.length];
    const frame = frames[index % frames.length];
    const mane = index % 3 === 0 ? paints[0] : dark;
    oval(group, coat, [0, 1.65, 0], [0.9, 0.43, 0.36]);
    oval(group, coat, [-0.65, 2.12, 0], [0.31, 0.78, 0.29], -0.35);
    oval(group, coat, [-0.99, 2.65, 0], [0.42, 0.27, 0.25], -0.22);
    oval(group, coat, [-1.28, 2.52, 0], [0.24, 0.19, 0.22]);
    for (const z of [-0.15, 0.15]) {
      oval(group, coat, [-0.86, 2.98, z], [0.085, 0.24, 0.095], -0.25);
      oval(group, dark, [-1.08, 2.71, z * 1.6], [0.047, 0.051, 0.025]);
      oval(group, brass, [-1.3, 2.54, z * 1.35], [0.025, 0.026, 0.014]);
    }
    for (let j = 0; j < 9; j++) {
      oval(group, mane, [-0.54 - j * 0.028, 1.96 + j * 0.106, 0], [0.16, 0.12, 0.31]);
    }
    oval(group, mane, [0.98, 1.42, 0], [0.18, 0.56, 0.17], 0.5);
    for (const z of [-0.26, 0.26]) {
      const offset = z > 0 ? 0.1 : -0.12;
      for (const front of [true, false]) {
        const x = front ? -0.55 : 0.57;
        const knee = [x + (front ? -0.28 : 0.26), 1.07 + offset, z];
        const hoof = [x + (front ? 0.07 : -0.16), 0.61 + offset, z];
        rod(group, [x, 1.62, z], knee, 0.12, coat);
        oval(group, coat, knee, [0.14, 0.14, 0.13]);
        rod(group, knee, hoof, 0.085, coat);
        oval(group, dark, hoof, [0.17, 0.1, 0.12]);
      }
    }
    oval(group, leather, [0.12, 2.02, 0], [0.49, 0.12, 0.39]);
    oval(group, leather, [0.46, 2.11, 0], [0.13, 0.16, 0.36]);
    for (const z of [-0.37, 0.37]) {
      rod(group, [0.1, 1.97, z], [0.1, 1.4, z], 0.026, leather);
      const stirrup = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.018, 6, 12), brass);
      stirrup.position.set(0.1, 1.39, z);
      group.add(stirrup);
      rod(group, [-1.2, 2.5, z * 0.66], [-0.18, 2.03, z], 0.018, leather);
    }
    if (index % 3 !== 0) separateBody(group, 'pivot');
    // Two kinds of bases recall the mismatched toys in the reference.
    for (const z of [-0.6, 0.6]) {
      if (index % 3 === 0) {
        const points = [];
        for (let j = 0; j <= 20; j++) {
          const x = -1.45 + j * 0.145;
          points.push(new THREE.Vector3(x, 0.08 + 3.57 - Math.sqrt(3.57 ** 2 - x ** 2), z));
        }
        const rocker = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 24, 0.065, 8, false), frame);
        rocker.castShadow = true;
        group.add(rocker);
        rod(group, [-0.65, 0.15, z], [-0.65, 0.85, z * 0.45], 0.045, frame);
        rod(group, [0.65, 0.15, z], [0.65, 0.85, z * 0.45], 0.045, frame);
      } else {
        rod(group, [-1.25, 0.08, z], [1.25, 0.08, z], 0.045, frame);
        for (const x of [-1.25, 1.25]) {
          rod(group, [x, 0.08, z], [x * 0.83, 1.45, z], 0.04, frame);
          rod(group, [x * 0.83, 1.45, z], [x * 0.62, 1.28, z * 0.4], 0.025, brass);
        }
      }
    }
    for (const x of [-1.25, 1.25]) rod(group, [x, 0.09, -0.6], [x, 0.09, 0.6], 0.04, frame);
    if (index % 3 === 0) makeRocker(group, 3.57);
    return group;
  }
  function springHorse() {
    const group = new THREE.Group();
    group.name = 'Ivory vintage spring horse';
    // Keep the rest of the installation's seeded arrangement unchanged.
    const savedSeed = seed;
    const ivory = paint('#efe0bd');
    const gold = paint('#c49859');
    const white = paint('#e8e4d8');
    const olive = paint('#66664b');
    const saddle = paint('#b47a4e');
    seed = savedSeed;
    const tube = (points, radius, material) => {
      const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
      const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(32, points.length * 3), radius, 8, false), material);
      mesh.castShadow = true;
      group.add(mesh);
    };
    oval(group, ivory, [0, 1.6, 0], [0.97, 0.48, 0.4]);
    oval(group, ivory, [-0.64, 2.12, 0], [0.43, 0.93, 0.34], -0.2);
    oval(group, ivory, [-0.84, 2.8, 0], [0.33, 0.55, 0.29], -0.17);
    oval(group, ivory, [-1.11, 3.13, 0], [0.47, 0.32, 0.27], -0.27);
    oval(group, ivory, [-1.49, 2.97, 0], [0.29, 0.2, 0.25]);
    oval(group, dark, [-1.38, 2.78, 0], [0.24, 0.045, 0.17], -0.18);
    oval(group, ivory, [-1.31, 2.73, 0], [0.24, 0.09, 0.18], 0.25);
    for (const side of [-1, 1]) {
      oval(group, ivory, [-0.84, 3.48, side * 0.19], [0.12, 0.29, 0.12], -0.5);
      oval(group, saddle, [-0.88, 3.49, side * 0.21], [0.065, 0.19, 0.065], -0.5);
      oval(group, saddle, [-1.15, 3.2, side * 0.247], [0.14, 0.14, 0.04]);
      oval(group, dark, [-1.17, 3.21, side * 0.275], [0.093, 0.1, 0.035]);
      oval(group, white, [-1.2, 3.25, side * 0.3], [0.025, 0.03, 0.01]);
      oval(group, saddle, [-1.62, 3.0, side * 0.2], [0.07, 0.04, 0.025]);
      tube([[-1.58, 3.07, side * 0.23], [-1.5, 2.85, side * 0.25], [-1.0, 3.0, side * 0.29], [-0.86, 3.27, side * 0.25]], 0.033, saddle);
      for (const x of [-1.49, -1.02]) {
        oval(group, brass, [x, x < -1.2 ? 2.91 : 3.03, side * 0.29], [0.065, 0.065, 0.025]);
      }
      // Swept, carved mane strands run down the back of the tall neck.
      for (let j = 0; j < 7; j++) {
        tube([[-1.1 + j * 0.055, 3.4, side * 0.13], [-0.64 + j * 0.035, 3.2, side * 0.24], [-0.43 + j * 0.03, 2.6, side * 0.26], [-0.25 + j * 0.025, 2.0, side * 0.25]], 0.035, gold);
      }
      const z = side * 0.29;
      tube([[-0.67, 1.65, z], [-1.08, 1.26, z], [-1.24, 0.96, z], [-0.7, 0.64, z], [-0.49, 0.76, z]], 0.13, ivory);
      tube([[0.64, 1.56, z], [0.89, 1.15, z], [0.49, 0.85, z], [0.39, 0.65, z]], 0.12, ivory);
      oval(group, saddle, [-0.49, 0.73, z], [0.15, 0.11, 0.14]);
      oval(group, saddle, [0.39, 0.65, z], [0.14, 0.1, 0.13]);
      oval(group, gold, [0.12, 1.77, side * 0.39], [0.59, 0.35, 0.055]);
      // Raised scrollwork along the saddle blanket.
      for (let j = 0; j < 5; j++) {
        const points = [];
        for (let k = 0; k <= 24; k++) {
          const a = k / 24 * Math.PI * 3;
          const r = 0.07 * (1 - k / 30);
          points.push([-0.3 + j * 0.2 + Math.cos(a) * r, 1.76 + Math.sin(a) * r, side * 0.45]);
        }
        tube(points, 0.012, saddle);
      }
      rod(group, [0.05, 1.9, side * 0.44], [0.05, 1.28, side * 0.44], 0.05, saddle);
      rod(group, [-0.6, 1.26, side * 0.25], [-0.6, 1.26, side * 0.7], 0.065, saddle);
    }
    oval(group, saddle, [0.12, 2.03, 0], [0.61, 0.14, 0.43]);
    oval(group, white, [0.12, 2.12, 0], [0.51, 0.095, 0.38]);
    oval(group, white, [0.55, 2.19, 0], [0.12, 0.19, 0.36]);
    for (let j = 0; j < 5; j++) {
      tube([[0.85, 1.82, (j - 2) * 0.055], [1.2, 2.15, (j - 2) * 0.07], [1.38, 1.96, (j - 2) * 0.07], [1.18, 1.45, (j - 2) * 0.07]], 0.06, gold);
    }
    separateBody(group);
    // Four actual helical springs suspend the horse inside its aged steel frame.
    for (const z of [-0.83, 0.83]) {
      rod(group, [-1.65, 0.07, z], [1.55, 0.07, z], 0.065, olive);
      for (const x of [-1.65, 1.55]) {
        rod(group, [x, 0.07, z], [x, 1.78, z], 0.065, olive);
        oval(group, white, [x, 1.8, z], [0.079, 0.035, 0.079]);
        const start = new THREE.Vector3(x, 1.68, z);
        const end = new THREE.Vector3(x < 0 ? -0.72 : 0.74, 1.38, Math.sign(z) * 0.43);
        const direction = end.clone().sub(start).normalize();
        const u = new THREE.Vector3().crossVectors(direction, new THREE.Vector3(0, 1, 0)).normalize();
        const v = new THREE.Vector3().crossVectors(direction, u).normalize();
        const points = [];
        for (let k = 0; k <= 220; k++) {
          const t = k / 220;
          const a = t * Math.PI * 2 * 18;
          const point = start.clone().lerp(end, t).addScaledVector(u, Math.cos(a) * 0.055).addScaledVector(v, Math.sin(a) * 0.055);
          points.push(point.toArray());
        }
        tube(points, 0.015, brass);
        flexibleSpring(group, start, end);
      }
    }
    for (const x of [-1.65, 1.55]) rod(group, [x, 0.07, -0.83], [x, 0.07, 0.83], 0.06, olive);
    return group;
  }
  function blueSpringPony() {
    const group = new THREE.Group();
    group.name = 'Turquoise saddle pony with blue spring frame';
    const cream = paint('#f0e2cb');
    const tan = paint('#cf9f67');
    const blue = paint('#158dc6');
    const turquoise = paint('#68c6d9');
    const yellow = paint('#d7cc85');
    const red = paint('#c4462d');
    const wood = paint('#c1a77d');
    const silver = new THREE.MeshStandardMaterial({ color: '#bfc7ca', metalness: 0.8, roughness: 0.32 });
    function tube(points, radius, material, segments = 48) {
      const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
      const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, segments, radius, 8, false), material);
      mesh.castShadow = true;
      group.add(mesh);
    }
    // Compact molded body and broad, downturned face of the reference toy.
    oval(group, tan, [0.05, 1.48, 0], [0.87, 0.46, 0.42]);
    oval(group, cream, [0.1, 1.6, 0], [0.8, 0.4, 0.4]);
    oval(group, cream, [-0.58, 1.95, 0], [0.4, 0.7, 0.34], -0.28);
    oval(group, tan, [-0.47, 2.24, 0], [0.29, 0.6, 0.28], -0.18);
    oval(group, cream, [-0.78, 2.51, 0], [0.34, 0.53, 0.31], 0.15);
    oval(group, cream, [-0.92, 2.25, 0], [0.32, 0.37, 0.28], -0.18);
    oval(group, cream, [-1.03, 2.05, 0], [0.28, 0.18, 0.29]);
    oval(group, red, [-0.87, 2.87, 0], [0.1, 0.13, 0.29]);
    for (const side of [-1, 1]) {
      const z = side * 0.28;
      oval(group, cream, [-0.56, 2.91, side * 0.19], [0.12, 0.22, 0.1], -0.3);
      oval(group, tan, [-0.57, 2.94, side * 0.21], [0.055, 0.13, 0.05], -0.3);
      oval(group, tan, [-0.88, 2.45, z], [0.14, 0.17, 0.035], -0.3);
      oval(group, dark, [-0.9, 2.45, z * 1.06], [0.075, 0.11, 0.025], -0.3);
      oval(group, red, [-1.12, 2.07, side * 0.245], [0.07, 0.08, 0.025]);
      tube([[-1.12, 2.2, z], [-0.92, 2.17, side * 0.31], [-0.65, 2.2, z]], 0.035, turquoise);
      tube([[-0.96, 2.2, side * 0.31], [-0.71, 2.55, side * 0.3], [-0.55, 2.83, side * 0.23]], 0.032, turquoise);
      rod(group, [-0.55, 2.61, side * 0.2], [-0.55, 2.61, side * 0.64], 0.065, wood);
      // Tucked legs and pale hooves are integral to the molded plastic shell.
      tube([[-0.55, 1.47, z], [-0.91, 1.18, z], [-0.79, 0.9, z], [-0.44, 1.0, z]], 0.14, cream);
      tube([[0.66, 1.52, z], [0.84, 1.23, z], [0.57, 1.02, z]], 0.14, cream);
      oval(group, tan, [-0.43, 0.99, z], [0.18, 0.11, 0.14]);
      oval(group, cream, [0.56, 1.01, z], [0.17, 0.11, 0.14]);
      // Turquoise skirt, pale inset, and raised spiral embossing.
      oval(group, turquoise, [0.08, 1.68, side * 0.38], [0.53, 0.42, 0.075], -0.12);
      oval(group, yellow, [0.4, 1.64, side * 0.43], [0.14, 0.23, 0.025], -0.2);
      const scroll = [];
      for (let k = 0; k <= 72; k++) {
        const a = k / 72 * Math.PI * 5;
        const r = 0.21 * (1 - k / 85);
        scroll.push([0.02 + Math.cos(a) * r, 1.63 + Math.sin(a) * r, side * 0.46]);
      }
      tube(scroll, 0.014, turquoise, 96);
      rod(group, [0.23, 1.44, side * 0.3], [0.23, 1.44, side * 0.74], 0.065, wood);
    }
    oval(group, turquoise, [0.13, 1.99, 0], [0.54, 0.16, 0.4]);
    for (const x of [-0.18, 0.37]) oval(group, silver, [x, 2.13, 0], [0.048, 0.02, 0.048]);
    for (let j = 0; j < 5; j++) {
      tube([[-0.42, 2.84, (j - 2) * 0.07], [-0.31, 2.5, (j - 2) * 0.08], [-0.26, 2.12, (j - 2) * 0.08]], 0.042, tan);
      tube([[0.76, 1.86, (j - 2) * 0.05], [0.98, 2.14, (j - 2) * 0.065], [1.12, 1.95, (j - 2) * 0.065], [1.01, 1.58, (j - 2) * 0.065]], 0.055, cream);
    }
    separateBody(group);
    // Rounded blue end frames, with horizontal silver suspension springs.
    for (const x of [-1.55, 1.55]) {
      tube([[x, 0.08, -0.96], [x, 1.5, -0.96], [x, 1.84, -0.81], [x, 1.88, 0], [x, 1.84, 0.81], [x, 1.5, 0.96], [x, 0.08, 0.96]], 0.065, blue, 72);
      rod(group, [x, 0.12, -0.96], [x, 0.12, 0.96], 0.06, blue);
      for (const z of [-0.96, 0.96]) {
        for (const y of [0.35, 0.78, 1.2]) {
          oval(group, dark, [x, y, z], [0.085, 0.095, 0.07]);
          oval(group, silver, [x, y, z + Math.sign(z) * 0.065], [0.042, 0.045, 0.025]);
        }
      }
      for (const side of [-1, 1]) {
        const start = new THREE.Vector3(x, 1.44, side * 0.72);
        const end = new THREE.Vector3(0.23, 1.44, side * 0.74);
        const anchor = x < 0 ? -0.68 : 0.83;
        end.x = anchor;
        rod(group, [anchor, 1.44, side * 0.35], end.toArray(), 0.055, wood);
        const handle = group.children.at(-1);
        handle.position.y -= 1.5;
        group.userData.ride.body.add(handle);
        const points = [];
        for (let k = 0; k <= 300; k++) {
          const t = k / 300;
          const a = t * Math.PI * 2 * 25;
          points.push([THREE.MathUtils.lerp(start.x, end.x, t), 1.44 + Math.cos(a) * 0.06, THREE.MathUtils.lerp(start.z, end.z, t) + Math.sin(a) * 0.06]);
        }
        tube(points, 0.017, silver, 600);
        flexibleSpring(group, start, end);
        oval(group, silver, start.toArray(), [0.08, 0.04, 0.06]);
      }
    }
    for (const z of [-0.96, 0.96]) rod(group, [-1.55, 0.09, z], [1.55, 0.09, z], 0.06, blue);
    return group;
  }
  function woodenRocker() {
    const group = new THREE.Group();
    group.name = 'Carved chestnut wooden rocking horse';
    const savedSeed = seed;
    const wood = paint('#b9652b');
    const edge = paint('#8b421e');
    seed = savedSeed;
    const eye = new THREE.MeshStandardMaterial({ color: '#a6d7df', roughness: 0.7 });
    // Wood grain flows across the chunky carved silhouette.
    const ctx = wood.map.image.getContext('2d');
    if (ctx.beginPath) {
      ctx.strokeStyle = 'rgba(73,30,8,0.19)';
      ctx.lineWidth = 0.7;
      for (let j = 0; j < 55; j++) {
        ctx.beginPath();
        for (let k = 0; k <= 16; k++) {
          const x = k * 8;
          const y = j * 2.4 + Math.sin(k * 0.45 + j * 0.25) * 2;
          if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      wood.map.needsUpdate = true;
    }
    function panel(points, depth, z, material = wood) {
      const shape = new THREE.Shape();
      shape.moveTo(...points[0]);
      for (const point of points.slice(1)) shape.lineTo(...point);
      shape.closePath();
      const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSegments: 3, steps: 1, bevelSize: 0.055, bevelThickness: 0.045 }), material);
      mesh.position.z = z - depth / 2;
      mesh.castShadow = true;
      group.add(mesh);
    }
    // Side profile faces left, matching the other toys' local orientation.
    panel([[0.85,0.67],[1.02,1.2],[0.85,1.85],[0.25,2.02],[-0.35,1.9],[-0.48,2.9],[-0.62,3.42],[-0.88,3.5],[-1.03,3.18],[-1.45,3.28],[-1.72,3.15],[-1.8,2.88],[-1.5,2.78],[-1.08,2.86],[-1.11,2.7],[-1.58,2.64],[-1.53,2.49],[-1.08,2.46],[-0.83,2.17],[-0.78,0.72]], 0.57, 0);
    // Jagged dark mane and saddle blanket are carved plates, not soft hair.
    panel([[-0.48,2.13],[-0.23,2.25],[-0.4,2.47],[-0.18,2.56],[-0.4,2.77],[-0.2,2.9],[-0.44,3.09],[-0.29,3.21],[-0.54,3.4],[-0.65,3.34]], 0.6, 0, edge);
    for (const side of [-1, 1]) {
      const z = side * 0.39;
      panel([[-0.53,1.7],[-0.93,1.58],[-1.05,1.23],[-0.88,0.97],[-1.17,0.59],[-0.94,0.36],[-0.6,0.6],[-0.35,1.16]], 0.18, z);
      panel([[0.63,1.63],[0.96,1.48],[1.02,1.1],[0.81,0.81],[1.09,0.58],[0.85,0.37],[0.48,0.64],[0.32,1.13]], 0.18, z);
      panel([[-0.2,1.98],[0.62,1.98],[0.58,1.62],[0.4,1.77],[0.28,1.55],[0.11,1.77],[-0.02,1.59]], 0.025, side * 0.31, dark);
      oval(group, eye, [-0.87, 3.04, side * 0.31], [0.085, 0.16, 0.025]);
      oval(group, paints[0], [-0.9, 3.09, side * 0.335], [0.024, 0.035, 0.012]);
      oval(group, dark, [-1.61, 3.12, side * 0.31], [0.04, 0.07, 0.02], -0.35);
      rod(group, [-0.6, 3.22, side * 0.29], [-0.6, 3.22, side * 0.77], 0.055, wood);
      rod(group, [-0.64, 3.13, side * 0.32], [-0.6, 2.47, side * 0.32], 0.018, dark);
      for (let j = 0; j < 4; j++) rod(group, [-1.48 + j * 0.1, 2.69, side * 0.32], [-1.48 + j * 0.1, 2.78, side * 0.32], 0.012, dark);
      const rail = [];
      for (let j = 0; j <= 32; j++) {
        const x = -1.65 + j * 3.3 / 32;
        rail.push([x, 0.055 + 3 - Math.sqrt(9 - x * x)]);
      }
      for (let j = 32; j >= 0; j--) {
        const x = -1.65 + j * 3.3 / 32;
        rail.push([x, 0.23 + 3 - Math.sqrt(9 - x * x)]);
      }
      panel(rail, 0.16, side * 0.65);
    }
    oval(group, wood, [0.24, 2.05, 0], [0.6, 0.09, 0.36]);
    for (const x of [-1.05, 1.05]) {
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 1.45), edge);
      brace.position.set(x, 0.36, 0);
      brace.castShadow = true;
      group.add(brace);
    }
    makeRocker(group, 3);
    return group;
  }
  for (let i = 0; i < 27; i++) {
    const outer = i < 17;
    const angle = (outer ? i / 17 : (i - 17) / 10) * Math.PI * 2;
    const radius = (outer ? 17 : 10) + (random() - 0.5) * 2;
    const x = Math.cos(angle) * radius;
    const z = -17 + Math.sin(angle) * radius;
    const toy = i === 2 ? springHorse() : i === 3 ? woodenRocker() : pony(i);
    const scale = 1.05 + random() * 0.42;
    toy.scale.setScalar(scale);
    toy.position.set(x, heightAt(x, z) + 0.08, z);
    toy.rotation.y = -angle + (random() - 0.5) * 0.8;
    henge.add(toy);
  }
  const bluePony = blueSpringPony();
  bluePony.scale.setScalar(1.4);
  bluePony.position.set(3, heightAt(3, 5) + 0.08, 5);
  bluePony.rotation.y = 0.35;
  henge.add(bluePony);
  return henge;
}
