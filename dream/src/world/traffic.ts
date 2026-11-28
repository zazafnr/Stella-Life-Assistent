// Verkehr: Flugautos auf Luftspuren über den Straßen, Sky-Bus, geparkte Fahrzeuge (Müllauto, Lieferwagen). Modelle aus Blender (vehicles.glb).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { Audio } from '../engine/audio';
import { SPOTS } from './layout';
import { ground } from './terrain';

interface Car { obj: THREE.Object3D; curve: THREE.CatmullRomCurve3; u: number; speed: number; len: number; bob: number; }

const LANES: { pts: [number, number, number][]; n: number; speed: number }[] = [
  // über der Hauptachse, zwei Höhen in Gegenrichtung
  { pts: [[-320, 22, 6], [-200, 24, -4], [-100, 26, -30], [0, 28, -40], [100, 26, -22], [200, 24, -6], [330, 22, -2]], n: 6, speed: 15 },
  { pts: [[330, 34, -12], [200, 32, -16], [100, 34, -34], [0, 36, -52], [-100, 33, -42], [-200, 32, -14], [-320, 30, -6]], n: 6, speed: 17 },
  // Nord–Süd über Skyport und Campus
  { pts: [[120, 28, -240], [118, 30, -60], [140, 30, 40], [170, 28, 120], [190, 26, 240]], n: 4, speed: 14 },
  { pts: [[40, 40, 240], [20, 42, 120], [0, 44, 0], [-20, 42, -120], [-40, 40, -240]], n: 4, speed: 16 },
  // Schleife hoch über dem Park
  { pts: [[-120, 48, -120], [-260, 50, -60], [-280, 52, 120], [-120, 50, 170], [-60, 48, 40]], n: 3, speed: 13 },
];

export class Traffic {
  cars: Car[] = [];
  private loader = new GLTFLoader();
  private hums: { pn: PannerNode; g: GainNode; car: Car | null }[] = [];
  private bus: { obj: THREE.Object3D; t: number } | null = null;
  parked: THREE.Object3D[] = [];

  constructor(private scene: THREE.Scene, private audio: Audio) { this.loader.setMeshoptDecoder(MeshoptDecoder); }

  async load(base: string) {
    const g = await this.loader.loadAsync(`${base}/models/vehicles.glb`).catch(() => null);
    if (!g) return;
    const get = (n: string) => g.scene.getObjectByName(n);
    const prep = (o: THREE.Object3D) => {
      const c = o.clone(true);
      c.position.set(0, 0, 0);
      c.traverse((m) => { const mm = m as THREE.Mesh; if (mm.isMesh) { mm.castShadow = true; mm.receiveShadow = true; } });
      return c;
    };
    const cars = ['car_coral', 'car_mint', 'car_pearl', 'car_sky', 'car_lemon', 'car_plum'].map(get).filter(Boolean) as THREE.Object3D[];
    let k = 0;
    for (const lane of LANES) {
      const curve = new THREE.CatmullRomCurve3(lane.pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, 'centripetal');
      const len = curve.getLength();
      for (let i = 0; i < lane.n; i++) {
        const obj = prep(cars[k++ % cars.length]!);
        this.scene.add(obj);
        this.cars.push({ obj, curve, u: i / lane.n + Math.random() * 0.05, speed: lane.speed * (0.9 + Math.random() * 0.2), len, bob: Math.random() * 6 });
      }
    }
    // geparkte Fahrzeuge an den Szenario-Orten
    const park = (name: string, spot: string, dx: number, dz: number, rot: number, hover = 0.45) => {
      const src = get(name); const sp = SPOTS[spot];
      if (!src || !sp) return;
      const o = prep(src);
      o.position.set(sp.x + dx, ground(sp.x + dx, sp.z + dz) + hover, sp.z + dz);
      o.rotation.y = rot;
      o.userData.hover = hover;
      this.scene.add(o); this.parked.push(o);
    };
    park('garbagetruck', 'garbage-truck', 3.4, 2.5, 0);
    park('van', 'delivery-van', 2.8, 1.5, 0);
    park('skybus', 'skybus-cabin', 4, -4.5, Math.PI / 2, 0.6);
    // ein Sky-Bus fliegt
    const busSrc = get('skybus');
    if (busSrc) { const o = prep(busSrc); this.scene.add(o); this.bus = { obj: o, t: 0 }; }
    // drei Summ-Stimmen, die sich die nächsten Autos nehmen
    const c = this.audio.ctx;
    for (let i = 0; i < 3; i++) {
      const pn = this.audio.panner(new THREE.Vector3(0, -999, 0));
      pn.refDistance = 8; pn.rolloffFactor = 1.4;
      const g2 = c.createGain(); g2.gain.value = 0;
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 96 + i * 17;
      const o2 = c.createOscillator(); o2.type = 'sine'; o2.frequency.value = 410 + i * 37;
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 600;
      const mix = c.createGain(); mix.gain.value = 0.06;
      o.connect(f); o2.connect(mix); f.connect(mix); mix.connect(g2); g2.connect(pn);
      o.start(); o2.start();
      this.hums.push({ pn, g: g2, car: null });
    }
  }

  update(dt: number, cam: THREE.Vector3) {
    const p = new THREE.Vector3(), tan = new THREE.Vector3();
    for (const car of this.cars) {
      car.u += (car.speed * dt) / car.len;
      if (car.u >= 1) car.u -= Math.floor(car.u);
      const u = Math.min(0.9995, Math.max(0, car.u));
      car.curve.getPointAt(u, p);
      car.curve.getTangentAt(u, tan);
      car.bob += dt;
      car.obj.position.copy(p).add(new THREE.Vector3(0, Math.sin(car.bob * 1.3) * 0.25, 0));
      const yaw = Math.atan2(tan.x, tan.z);
      const ahead = new THREE.Vector3(); car.curve.getTangentAt(Math.min(0.9995, u + 0.01), ahead);
      const turn = Math.atan2(ahead.x, ahead.z) - yaw;
      car.obj.rotation.set(-tan.y * 0.6, yaw, -Math.atan2(Math.sin(turn), Math.cos(turn)) * 6, 'YXZ');
    }
    for (const o of this.parked) o.position.y = ground(o.position.x, o.position.z) + (o.userData.hover as number) + Math.sin(performance.now() / 700 + o.position.x) * 0.04;
    if (this.bus) {
      this.bus.t += dt * 0.012;
      const a = this.bus.t * Math.PI * 2;
      this.bus.obj.position.set(60 + Math.cos(a) * 220, 55 + Math.sin(a * 2) * 4, 20 + Math.sin(a) * 140);
      this.bus.obj.rotation.y = Math.atan2(-Math.sin(a) * 220, Math.cos(a) * 140);
    }
    // Summen der drei nächsten Autos
    const sorted = [...this.cars].sort((a, b) => a.obj.position.distanceToSquared(cam) - b.obj.position.distanceToSquared(cam)).slice(0, this.hums.length);
    const t = this.audio.ctx.currentTime;
    this.hums.forEach((h, i) => {
      const car = sorted[i];
      if (!car) return;
      const q = car.obj.position;
      h.pn.positionX.setTargetAtTime(q.x, t, 0.05); h.pn.positionY.setTargetAtTime(q.y, t, 0.05); h.pn.positionZ.setTargetAtTime(q.z, t, 0.05);
      h.g.gain.setTargetAtTime(h.car === car ? 1 : 0, t, h.car === car ? 0.6 : 0.2);
      h.car = car;
    });
  }
}
