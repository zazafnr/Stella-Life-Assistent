// Verkehr: Flugautos auf Luftspuren über den Straßen, Sky-Bus, geparkte Fahrzeuge (Müllauto, Lieferwagen). Modelle aus Blender (vehicles.glb).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { Audio } from '../engine/audio';
import { SPOTS, AIR_LANES } from './layout';
import { ground } from './terrain';
import { mergeByMaterial } from './merge';

interface Car { obj: THREE.Object3D; curve: THREE.CatmullRomCurve3; u: number; speed: number; len: number; bob: number; model: number; idx: number; }

const LANES = AIR_LANES;

/** ferne Flugautos: zwei instanzierte Meshes (Körper + Leuchtring), auf Kreisbahnen um die Stadt */
class Swarm {
  body: THREE.InstancedMesh; glow: THREE.InstancedMesh;
  private orbits: { r: number; rz: number; y: number; a: number; w: number; lane: number }[] = [];
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private p = new THREE.Vector3(); private s = new THREE.Vector3(1, 1, 1);
  constructor(scene: THREE.Scene, n: number) {
    const g = new THREE.CapsuleGeometry(0.9, 2.6, 4, 10); g.rotateX(Math.PI / 2); g.scale(1, 0.55, 1);
    this.body = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0xdfe5ec, metalness: 0.8, roughness: 0.25 }), n);
    const r = new THREE.TorusGeometry(1.0, 0.16, 6, 16); r.rotateX(Math.PI / 2); r.translate(0, -0.35, 0);
    this.glow = new THREE.InstancedMesh(r, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 2.2, 3.0), toneMapped: false }), n);
    let seed = 77; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < n; i++) {
      const lane = Math.floor(rnd() * 6);
      this.orbits.push({ r: 380 + lane * 70 + rnd() * 30, rz: 0.78, y: 55 + lane * 22 + rnd() * 10, a: rnd() * Math.PI * 2, w: (0.018 + rnd() * 0.01) * (lane % 2 ? 1 : -1), lane });
    }
    for (const im of [this.body, this.glow]) { im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(im); }
  }
  update(dt: number) {
    this.orbits.forEach((o, i) => {
      o.a += o.w * dt;
      this.p.set(Math.cos(o.a) * o.r, o.y + Math.sin(o.a * 3 + i) * 2, Math.sin(o.a) * o.r * o.rz);
      const yaw = Math.atan2(-Math.sin(o.a) * Math.sign(o.w), Math.cos(o.a) * o.rz * Math.sign(o.w));
      this.q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
      this.m.compose(this.p, this.q, this.s);
      this.body.setMatrixAt(i, this.m); this.glow.setMatrixAt(i, this.m);
    });
    this.body.instanceMatrix.needsUpdate = true; this.glow.instanceMatrix.needsUpdate = true;
  }
}

export class Traffic {
  cars: Car[] = [];
  private swarm: Swarm | null = null;
  /** je Automodell die instanzierten Meshes (eins je Material): ein Zeichenbefehl je Material für alle Autos dieses Modells */
  private inst: THREE.InstancedMesh[][] = [];
  private loader = new GLTFLoader();
  private hums: { pn: PannerNode; g: GainNode; car: Car | null }[] = [];
  private bus: { obj: THREE.Object3D; t: number } | null = null;
  parked: THREE.Object3D[] = [];

  constructor(private scene: THREE.Scene, private audio: Audio) { this.loader.setMeshoptDecoder(MeshoptDecoder); }

  async load(base: string) {
    this.swarm = new Swarm(this.scene, 140);
    const g = await this.loader.loadAsync(`${base}/models/vehicles-v3.glb`).catch(() => null);
    if (!g) return;
    const get = (n: string) => g.scene.getObjectByName(n);
    const prep = (o: THREE.Object3D) => {
      const c = o.clone(true);
      c.position.set(0, 0, 0);
      c.traverse((m) => { const mm = m as THREE.Mesh; if (mm.isMesh) { mm.castShadow = true; mm.receiveShadow = true; } });
      return c;
    };
    const cars = ['car_silver', 'car_white', 'car_graphite', 'car_blue', 'car_champagne', 'car_silver2'].map(get).filter(Boolean) as THREE.Object3D[];
    let k = 0;
    const counts = cars.map(() => 0);
    for (const lane of LANES) {
      const curve = new THREE.CatmullRomCurve3(lane.pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, 'centripetal');
      const len = curve.getLength();
      for (let i = 0; i < lane.n; i++) {
        const model = k++ % cars.length;
        const obj = new THREE.Object3D(); // nur Lage/Drehung; gezeichnet wird über die Instanzen
        this.cars.push({ obj, curve, u: i / lane.n + Math.random() * 0.05, speed: lane.speed * (0.9 + Math.random() * 0.2), len, bob: Math.random() * 6, model, idx: counts[model]!++ });
      }
    }
    cars.forEach((src, mi) => {
      const tpl = src.clone(true); tpl.position.set(0, 0, 0); tpl.rotation.set(0, 0, 0); tpl.scale.set(1, 1, 1);
      const list: THREE.InstancedMesh[] = [];
      for (const [mat, geo] of mergeByMaterial(tpl)) {
        const im = new THREE.InstancedMesh(geo, mat, Math.max(1, counts[mi]!));
        im.count = counts[mi]!; im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; im.layers.set(2);
        im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        this.scene.add(im); list.push(im);
      }
      this.inst[mi] = list;
    });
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
    this.swarm?.update(dt);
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
      car.obj.updateMatrix();
      for (const im of this.inst[car.model] ?? []) im.setMatrixAt(car.idx, car.obj.matrix);
    }
    for (const list of this.inst) for (const im of list) im.instanceMatrix.needsUpdate = true;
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
