// See mit echter Spiegelung (Water.js). Die Wellen-Normalen werden hier erzeugt (kachelbar), keine Bilddatei nötig.
import * as THREE from 'three';
import { Water } from 'three/examples/jsm/objects/Water.js';
import { LAKE, WATER_LEVEL } from './layout';

export function waveNormals(size = 256): THREE.Texture {
  const h = new Float32Array(size * size);
  // kachelbare Summe von Wellen
  const waves: [number, number, number, number][] = [];
  let seed = 7;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 24; i++) waves.push([Math.round(1 + r() * 10) * (r() < 0.5 ? -1 : 1), Math.round(1 + r() * 10) * (r() < 0.5 ? -1 : 1), r() * Math.PI * 2, 1 / (1 + i * 0.35)]);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let v = 0;
    for (const [kx, ky, p, a] of waves) v += Math.sin(((kx * x + ky * y) / size) * Math.PI * 2 + p) * a;
    h[y * size + x] = v;
  }
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const xl = h[y * size + ((x - 1 + size) % size)]!, xr = h[y * size + ((x + 1) % size)]!;
    const yu = h[((y - 1 + size) % size) * size + x]!, yd = h[((y + 1) % size) * size + x]!;
    const n = new THREE.Vector3((xl - xr) * 0.25, (yu - yd) * 0.25, 1).normalize();
    const i = (y * size + x) * 4;
    data[i] = (n.x * 0.5 + 0.5) * 255; data[i + 1] = (n.y * 0.5 + 0.5) * 255; data[i + 2] = (n.z * 0.5 + 0.5) * 255; data[i + 3] = 255;
  }
  const t = new THREE.DataTexture(data, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

export function createWater(sunDir: THREE.Vector3, fog: boolean): Water {
  const geo = new THREE.CircleGeometry(1, 96);
  geo.scale(LAKE.rx * 1.05, LAKE.rz * 1.05, 1);
  const water = new Water(geo, {
    textureWidth: 512, textureHeight: 512,
    waterNormals: waveNormals(),
    sunDirection: sunDir.clone().normalize(),
    sunColor: 0xfff4e0,
    waterColor: 0x1a5566,
    distortionScale: 2.4,
    fog,
    alpha: 0.96,
  });
  water.rotation.x = -Math.PI / 2;
  water.position.set(LAKE.x, WATER_LEVEL, LAKE.z);
  const m = water.material as THREE.ShaderMaterial;
  m.uniforms.size!.value = 3.2;
  // Wasser spiegelt physikalisch nur ~4 % senkrecht (Water.js nimmt 30 % → wirkt wie Eis)
  m.fragmentShader = m.fragmentShader.replace('float rf0 = 0.3;', 'float rf0 = 0.035;');
  water.name = 'lake';
  // Spiegelung nur rendern, wenn man nah genug ist, um sie zu sehen
  const mirror = water.onBeforeRender;
  const center = new THREE.Vector3(LAKE.x, WATER_LEVEL, LAKE.z);
  water.onBeforeRender = function (...args) {
    const cam = args[2] as THREE.Camera;
    if (cam.position.distanceTo(center) < 230) mirror.apply(this, args);
  };
  return water;
}
