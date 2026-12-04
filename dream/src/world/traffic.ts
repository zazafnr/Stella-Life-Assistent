// Verkehr: Flugautos auf Luftspuren über den Straßen, Sky-Bus, geparkte Fahrzeuge (Müllauto, Lieferwagen). Modelle aus Blender (vehicles.glb).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { Audio } from '../engine/audio';
import { SPOTS, AIR_LANES } from './layout';
import { ground } from './terrain';
import { mergeByMaterial } from './merge';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { roadLanes, STREET_INFO } from './streets';
import { pointAt } from './layout';
import { slab } from './arch';
import type { Player } from '../engine/player';

/** Fahrzeuge im Stil der Stadt (statt der alten Blender-Modelle): weißer, abgerundeter Körper, dunkles Glas, Lichtleisten, Schwebekufen */
function vehicle(kind: 'van' | 'garbage'): THREE.Group {
  const M = {
    body: new THREE.MeshPhysicalMaterial({ color: kind === 'van' ? 0xf1f0ec : 0xe9ece8, roughness: 0.28, metalness: 0.1, clearcoat: 0.7, clearcoatRoughness: 0.15 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x1a2430, roughness: 0.06, metalness: 0.6, clearcoat: 1, envMapIntensity: 1.6 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x2b2f35, roughness: 0.5, metalness: 0.4 }),
    accent: new THREE.MeshStandardMaterial({ color: kind === 'van' ? 0xe8743a : 0x3f9a62, roughness: 0.45 }),
    glow: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x8ae9ff, emissiveIntensity: 3.2 }),
    tail: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xff3b3b, emissiveIntensity: 2.2 }),
  };
  const parts: Record<keyof typeof M, THREE.BufferGeometry[]> = { body: [], glass: [], dark: [], accent: [], glow: [], tail: [] };
  const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  if (kind === 'van') {
    // Lieferwagen ~5 m: Kastenaufbau, schräge Frontscheibe, orangefarbenes Band, Schiebetür-Fuge
    parts.body.push(slab(2.0, 5.0, 1.55, 0.5, 0.35, 0.25));
    parts.body.push(slab(1.96, 3.4, 0.75, 0.45, 1.85, 0.25).translate(0, 0, -0.75));
    parts.glass.push(slab(1.9, 1.5, 0.7, 0.42, 1.82, 0.2).translate(0, 0, 1.55));
    parts.glass.push(box(2.02, 0.42, 1.1, 0, 2.15, 0.4));
    parts.accent.push(box(2.03, 0.22, 3.6, 0, 1.25, -0.55));
    parts.dark.push(box(2.03, 1.1, 0.03, 0, 1.25, 0.35));
    parts.tail.push(box(1.7, 0.08, 0.04, 0, 1.6, -2.5));
    parts.glow.push(box(1.6, 0.06, 0.04, 0, 1.05, 2.5));
  } else {
    // Müllauto ~6,5 m: Fahrerhaus vorn, grüner Wertstoffbehälter mit Rippen, Schüttung hinten
    parts.body.push(slab(2.3, 2.0, 2.2, 0.5, 0.4, 0.25).translate(0, 0, 2.15));
    parts.glass.push(slab(2.2, 1.2, 0.9, 0.42, 1.55, 0.2).translate(0, 0, 2.55));
    parts.accent.push(slab(2.4, 4.3, 2.6, 0.55, 0.45, 0.25).translate(0, 0, -0.95));
    for (let i = 0; i < 5; i++) parts.body.push(box(2.46, 2.3, 0.12, 0, 1.75, -2.6 + i * 0.8));
    parts.dark.push(slab(2.2, 0.9, 1.6, 0.3, 0.6, 0.15).translate(0, 0, -3.4));
    parts.glow.push(box(2.0, 0.06, 0.04, 0, 1.1, 3.16));
    parts.tail.push(box(1.9, 0.08, 0.04, 0, 1.5, -3.86));
    parts.body.push(box(2.0, 0.08, 0.5, 0, 3.08, 1.9));
    parts.glow.push(box(0.6, 0.12, 0.3, 0, 3.15, 1.9)); // Rundumleuchte (gelb wirkt hier kalt-weiß)
  }
  // Schwebekufen mit Lichtleiste darunter
  const len = kind === 'van' ? 4.2 : 5.6;
  for (const x of [-0.8, 0.8]) { parts.dark.push(slab(0.42, len, 0.22, 0.2, 0.12, 0.08).translate(x, 0, 0)); parts.glow.push(box(0.3, 0.02, len - 0.4, x, 0.11, 0)); }
  const g = new THREE.Group();
  for (const k of Object.keys(parts) as (keyof typeof M)[]) {
    if (!parts[k].length) continue;
    const geos = parts[k].map((x) => { const y = x.index ? x.toNonIndexed() : x; for (const n of Object.keys(y.attributes)) if (!['position', 'normal', 'uv'].includes(n)) y.deleteAttribute(n); return y; });
    const merged = mergeGeometries(geos, false);
    if (!merged) continue;
    const m = new THREE.Mesh(merged, M[k]);
    m.castShadow = k !== 'glow' && k !== 'tail'; m.receiveShadow = true;
    g.add(m);
  }
  g.userData.len = kind === 'van' ? 5.0 : 7.8;
  return g;
}

/** Fahrspur am Boden: Autos landen am Straßenanfang, schweben 55 cm über der Fahrbahn, heben am Ende ab und fliegen hoch über der Straße zurück */
interface RoadLane { curve: THREE.CatmullRomCurve3; len: number; factor: number; }
interface Car { obj: THREE.Object3D; curve: THREE.CatmullRomCurve3; u: number; speed: number; len: number; bob: number; model: number; idx: number; road?: RoadLane; }

const HOVER = 0.55;
/** geschlossene Schleife: Straße → Steigflug mit Wende → Rückflug über dem anderen Gehsteig → Sinkflug mit Wende → Straße */
function roadLoop(pts: [number, number][], back: number): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  const g = (x: number, z: number) => ground(x, z);
  for (const [x, z] of pts) out.push(new THREE.Vector3(x, g(x, z) + HOVER, z));
  const dirAt = (a: [number, number], b: [number, number]) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l] as const; };
  const R = 5, lat = 2 * R; // Wende nach links, Rückweg 10 m seitlich versetzt
  const end = pts[pts.length - 1]!, start = pts[0]!;
  const [ex, ez] = dirAt(pts[pts.length - 2]!, end), [sx, sz] = dirAt(start, pts[1]!);
  const ge = g(end[0], end[1]), gs = g(start[0], start[1]);
  // Steigflug geradeaus, dann Wende (nach links = −Normale; Normale = (−dz, dx))
  for (const [k, h] of [[10, 1.4], [22, 5], [34, 11]] as const) out.push(new THREE.Vector3(end[0] + ex * k, ge + h, end[1] + ez * k));
  const nEx = -ez, nEz = ex;
  const ce = [end[0] + ex * 40 - nEx * R, end[1] + ez * 40 - nEz * R];
  for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI; out.push(new THREE.Vector3(ce[0]! + nEx * R * Math.cos(a) + ex * R * Math.sin(a), ge + 15 + (back - 15) * (i / 6), ce[1]! + nEz * R * Math.cos(a) + ez * R * Math.sin(a))); }
  // Rückflug über der Straße, seitlich versetzt
  for (let i = pts.length - 1; i >= 0; i -= 5) {
    const a = pts[Math.max(0, i - 1)]!, b = pts[Math.min(pts.length - 1, i + 1)]!;
    const [dx, dz] = dirAt(a, b);
    out.push(new THREE.Vector3(pts[i]![0] + dz * lat, Math.max(g(pts[i]![0], pts[i]![1]), gs) + back, pts[i]![1] - dx * lat));
  }
  const nSx = -sz, nSz = sx;
  const cs = [start[0] - sx * 40 - nSx * R, start[1] - sz * 40 - nSz * R];
  for (let i = 0; i <= 6; i++) { const a = Math.PI + (i / 6) * Math.PI; out.push(new THREE.Vector3(cs[0]! + nSx * R * Math.cos(a) + sx * R * Math.sin(a), gs + back - (back - 14) * (i / 6), cs[1]! + nSz * R * Math.cos(a) + sz * R * Math.sin(a))); }
  for (const [k, h] of [[30, 9], [19, 3.8], [9, 1.2]] as const) out.push(new THREE.Vector3(start[0] - sx * k, gs + h, start[1] - sz * k));
  return out;
}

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
  private roads: RoadLane[] = [];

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
    // Schwebeautos auf den Straßen
    const lanes = roadLanes();
    lanes.forEach((ln, li) => {
      const curve = new THREE.CatmullRomCurve3(roadLoop(ln.pts, 36 + (li % 2) * 5), true, 'centripetal');
      const len = curve.getLength();
      const road: RoadLane = { curve, len, factor: 1 };
      this.roads.push(road);
      const n = 7;
      for (let i = 0; i < n; i++) {
        const model = k++ % cars.length;
        this.cars.push({ obj: new THREE.Object3D(), curve, u: (i + Math.random() * 0.3) / n, speed: 0, len, bob: Math.random() * 6, model, idx: counts[model]!++, road });
      }
    });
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
      const src = name === 'van' || name === 'garbagetruck' ? null : get(name); const sp = SPOTS[spot];
      if (!sp) return;
      const o = name === 'van' ? vehicle('van') : name === 'garbagetruck' ? vehicle('garbage') : src ? prep(src) : null;
      if (!o) return;
      if (name === 'van' || name === 'garbagetruck') hover = 0.08;
      o.position.set(sp.x + dx, ground(sp.x + dx, sp.z + dz) + hover, sp.z + dz);
      o.rotation.y = rot;
      o.userData.hover = hover;
      this.scene.add(o); this.parked.push(o);
    };
    park('garbagetruck', 'garbage-truck', 3.4, 2.5, 0);
    park('van', 'delivery-van', 3.4, 1.5, 0);
    // geparkte Schwebeautos am Rand der Wohnstraße
    {
      const lane = STREET_INFO.find((i) => i.st.id === 'homes-lane');
      if (lane) for (const [s, side, name] of [[38, -1, 'car_white'], [92, 1, 'car_champagne'], [112, -1, 'car_graphite']] as const) {
        const src = get(name); if (!src) continue;
        const p = pointAt(lane.st.pts, s);
        const o = prep(src);
        const x = p.x + p.nx * side * 1.35, z = p.z + p.nz * side * 1.35;
        o.position.set(x, ground(x, z) + 0.42, z);
        o.rotation.y = Math.atan2(p.dx * side, p.dz * side);
        o.userData.hover = 0.42; o.userData.len = 4.6;
        this.scene.add(o); this.parked.push(o);
      }
    }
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

  /** feste Hindernisse für den Spieler: geparkte Fahrzeuge als Kreise entlang der Längsachse */
  parkedColliders(): { x: number; z: number; r: number }[] {
    const out: { x: number; z: number; r: number }[] = [];
    for (const o of this.parked) {
      const len = (o.userData.len as number) ?? 4.6, r = len > 6 ? 1.3 : 1.05;
      const fx = Math.sin(o.rotation.y), fz = Math.cos(o.rotation.y);
      for (let a = -len / 2 + r; a <= len / 2 - r + 0.01; a += r * 0.9) out.push({ x: o.position.x + fx * a, z: o.position.z + fz * a, r });
    }
    return out;
  }

  /** Spieler gegen fahrende Schwebeautos: nicht hindurchlaufen; wer angefahren wird, fliegt zur Seite */
  collide(pl: Player) {
    for (const car of this.cars) {
      if (!car.road) continue;
      const o = car.obj.position;
      if (Math.abs(o.x - pl.pos.x) > 4 || Math.abs(o.z - pl.pos.z) > 4) continue;
      if (o.y - pl.pos.y > 1.8) continue; // über einem hinweg
      const fx = Math.sin(car.obj.rotation.y), fz = Math.cos(car.obj.rotation.y);
      const dx = pl.pos.x - o.x, dz = pl.pos.z - o.z;
      const along = dx * fx + dz * fz, side = dx * fz - dz * fx;
      const HL = 2.4, HW = 1.05 + 0.38;
      if (Math.abs(along) > HL + 0.38 || Math.abs(side) > HW) continue;
      const sg = Math.sign(side) || 1;
      const pushS = HW - Math.abs(side), pushA = HL + 0.38 - Math.abs(along);
      if (pushS < pushA) { pl.pos.x += fz * sg * pushS; pl.pos.z -= fx * sg * pushS; }
      else { const sa = Math.sign(along) || 1; pl.pos.x += fx * sa * pushA; pl.pos.z += fz * sa * pushA; }
      if (car.speed > 1.5 && along > 0) {
        // Stoß: zur Seite und etwas in Fahrtrichtung, kurz in die Luft
        pl.vel.x += (fz * sg * 4.5 + fx * car.speed * 0.6); pl.vel.z += (-fx * sg * 4.5 + fz * car.speed * 0.6);
        if (!pl.airborne) { pl.vy = 2.6; pl.airborne = true; }
      }
    }
  }

  update(dt: number, cam: THREE.Vector3) {
    this.swarm?.update(dt);
    const p = new THREE.Vector3(), tan = new THREE.Vector3();
    // Bremsen: steht der Spieler auf einer Fahrspur vor einem Auto, hält die ganze Spur an (so fährt keiner auf)
    for (const r of this.roads) {
      let stop = false;
      for (const car of this.cars) {
        if (car.road !== r || car.obj.position.y - ground(car.obj.position.x, car.obj.position.z) > 2.5) continue;
        r.curve.getTangentAt(Math.min(0.9995, Math.max(0, car.u)), tan);
        const wx = cam.x - car.obj.position.x, wz = cam.z - car.obj.position.z;
        const tl = Math.hypot(tan.x, tan.z) || 1, ahead = (wx * tan.x + wz * tan.z) / tl, side = Math.abs(wx * tan.z - wz * tan.x) / tl;
        if (ahead > 0 && ahead < 10 && side < 1.7) stop = true;
      }
      r.factor += ((stop ? 0 : 1) - r.factor) * Math.min(1, dt * (stop ? 3 : 0.8));
    }
    for (const car of this.cars) {
      if (car.road) {
        const h = car.obj.position.y - ground(car.obj.position.x, car.obj.position.z);
        car.speed = (11 + Math.min(1, Math.max(0, h) / 20) * 9) * car.road.factor;
      }
      car.u += (car.speed * dt) / car.len;
      if (car.u >= 1) car.u -= Math.floor(car.u);
      const u = Math.min(0.9995, Math.max(0, car.u));
      car.curve.getPointAt(u, p);
      car.curve.getTangentAt(u, tan);
      car.bob += dt;
      const low = car.road ? Math.min(1, Math.max(0, p.y - ground(p.x, p.z) - HOVER) / 5) : 1; // am Boden: ruhig, kaum Schräglage
      car.obj.position.copy(p).add(new THREE.Vector3(0, Math.sin(car.bob * 1.3) * (0.03 + 0.22 * low), 0));
      const yaw = Math.atan2(tan.x, tan.z);
      const ahead = new THREE.Vector3(); car.curve.getTangentAt(Math.min(0.9995, u + 0.01), ahead);
      const turn = Math.atan2(ahead.x, ahead.z) - yaw;
      car.obj.rotation.set(-tan.y * 0.6, yaw, -Math.atan2(Math.sin(turn), Math.cos(turn)) * (car.road ? 2 + 4 * low : 6), 'YXZ');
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
