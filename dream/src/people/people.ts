// Figuren laden (Rocketbox-GLB, siehe tools/people.py), klonen, aufstellen, bewegen.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import PEOPLE from '../../scenarios/people.json';
import { Rig, type Pose } from './rig';
import { ground } from '../world/terrain';

export interface PersonDef { base: string; skin: number | null; scale: number; build: string; }
const DEFS = PEOPLE as unknown as Record<string, PersonDef>;

/** Böden über dem Gelände (Innenräume, interiors.ts): Höhe oder null */
export const floorHook: { fn: ((x: number, z: number) => number | null) | null } = { fn: null };
const floorAt = (x: number, z: number) => floorHook.fn?.(x, z) ?? ground(x, z);

/** Ablauf einer Figur: hingehen, dann dur Sekunden in Haltung pose verweilen (dur 0 = nur Wegpunkt) */
export interface Chore { x: number; z: number; dur: number; face?: number; pose?: Pose; look?: THREE.Vector3; phone?: boolean; /** trinkt ab und zu aus einer Tasse */ sip?: boolean; /** unterhält sich (Mund, Gesten) */ chat?: boolean; }

export function fileFor(id: string): string {
  const d = DEFS[id];
  if (!d) throw new Error(`unbekannte Figur ${id}`);
  return d.base + (d.skin !== null ? `-s${Math.round(d.skin * 100)}` : '');
}

/** Nur die Gesichts-Morphs behalten, die das Rig nutzt (175 → 7): sonst prüft der Vertex-Shader 175 Gewichte je Punkt. */
const KEEP_MORPHS = ['AA_VI_10_aa', 'AA_VI_13_O', 'AA_VI_11_E', 'AK_09_EyeBlinkLeft', 'AK_10_EyeBlinkRight', 'AK_44_MouthSmileLeft', 'AK_45_MouthSmileRight'];
function slimMorphs(m: THREE.Mesh) {
  const dict = m.morphTargetDictionary;
  const g = m.geometry;
  if (!dict || !g.morphAttributes.position) return;
  const keep = KEEP_MORPHS.filter((n) => dict[n] !== undefined);
  for (const key of Object.keys(g.morphAttributes)) g.morphAttributes[key] = keep.map((n) => g.morphAttributes[key]![dict[n]!]!);
  m.morphTargetDictionary = Object.fromEntries(keep.map((n, i) => [n, i]));
  m.morphTargetInfluences = keep.map(() => 0);
}

/**
 * Moderne Kleidung 2126: Hautpixel (Farbton/Sättigung wie in tools/people.py) bleiben, alle anderen Körpertextur-Pixel werden
 * auf eine ruhige, helle Palette umgefärbt (Oberteil/hell → A, Hose/dunkel → B), Schattierung und Stoffstruktur bleiben.
 */
const OUTFITS: [number, number][] = [
  [0xf2f1ee, 0x8b9097], [0xe9e6df, 0x2e3238], [0xd9dde2, 0x4a4f57], [0xf4f2ee, 0xc9b79c], [0xe6ece6, 0x6f8a78],
  [0x2b2f35, 0xd8d4cc], [0xefe7dc, 0x9a8a74], [0xdfe6ee, 0x33475f], [0xf6f6f4, 0xb8bcc2], [0xc9c4ba, 0x3a3d42],
];
function modernize(mat: THREE.MeshStandardMaterial, file: string) {
  const h = [...file].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const [a, b] = OUTFITS[h % OUTFITS.length]!;
  const uA = new THREE.Color(a), uB = new THREE.Color(b);
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uOutA = { value: uA }; sh.uniforms.uOutB = { value: uB };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uOutA; uniform vec3 uOutB;')
      .replace('#include <map_fragment>', `#include <map_fragment>
{
  vec3 c = diffuseColor.rgb;
  vec3 s = pow(max(c, vec3(0.0)), vec3(1.0 / 2.2));
  float mx = max(s.r, max(s.g, s.b)), mn = min(s.r, min(s.g, s.b));
  float sat = (mx - mn) / max(mx, 1e-4);
  float hue = mod(degrees(atan(sqrt(3.0) * (s.g - s.b), 2.0 * s.r - s.g - s.b)) + 360.0, 360.0);
  float hd = abs(mod(hue + 180.0, 360.0) - 180.0 - 18.0);
  float skin = clamp(1.0 - hd / 24.0, 0.0, 1.0) * clamp((sat - 0.1) / 0.1, 0.0, 1.0) * clamp((0.8 - sat) / 0.12, 0.0, 1.0)
             * clamp((mx - 0.16) / 0.15, 0.0, 1.0) * step(s.g, s.r) * step(s.b * 0.85, s.g);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float tl = smoothstep(0.035, 0.11, l);
  vec3 outfit = mix(uOutB, uOutA, tl);
  // Stoffstruktur erhalten: Helligkeit relativ zur typischen Helligkeit dieser Kleidungsklasse
  float shade = clamp(pow(l / mix(0.028, 0.22, tl), 0.8), 0.35, 1.35);
  diffuseColor.rgb = mix(outfit * shade, c, smoothstep(0.35, 0.75, skin));
}`);
  };
  mat.customProgramCacheKey = () => 'outfit-' + (h % OUTFITS.length);
}

export class PeopleLoader {
  private gltf = new GLTFLoader();
  private cache = new Map<string, Promise<THREE.Group>>();
  constructor(private base: string) { this.gltf.setMeshoptDecoder(MeshoptDecoder); }
  load(id: string): Promise<THREE.Group> {
    const file = fileFor(id);
    let p = this.cache.get(file);
    if (!p) {
      p = this.gltf.loadAsync(`${this.base}/people/${file}.glb`).then((g) => {
        g.scene.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh) {
            slimMorphs(m);
            m.castShadow = true; m.receiveShadow = true;
            m.layers.set(2); // nicht in der Seespiegelung (spart einen ganzen Durchgang)
            // kleine Gesichtsteile: nie Schatten, aus der Ferne ausgeblendet (world.ts)
            const mn = (Array.isArray(m.material) ? m.material[0]! : m.material).name.toLowerCase();
            if (/eyebrow|eyelash|low-poly|high-poly/.test(mn)) { m.userData.face = true; m.castShadow = false; }
            m.frustumCulled = false; // Skinned-Bounding-Box stimmt bei geänderter Pose nicht
            for (const mat of (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshStandardMaterial[]) {
              mat.envMapIntensity = 0.7;
              // Haare, Brauen, Wimpern: ausgeschnitten statt halbtransparent (Rocketbox „opacity“, MPFB-Export BLEND)
              if (mat.name.includes('opacity') || mat.transparent) { mat.alphaTest = 0.45; mat.transparent = false; mat.depthWrite = true; mat.side = THREE.DoubleSide; mat.alphaToCoverage = false; }
              if (mat.roughness !== undefined) mat.roughness = Math.max(mat.roughness, 0.55);
              // nur Rocketbox (Materialnamen m001_…/f001_…); MPFB-Figuren (h-…) sind schon modern gekleidet
              if (/^[mf]\d{3}_/.test(mat.name) && !/head|opacity|glasses|helmet|tools|stetoskop|keffiyeh/i.test(mat.name) && mat.map) modernize(mat, file);
            }
          }
        });
        // Füße auf y = 0: MPFB-Figuren haben ihren Ursprung auf Beckenhöhe (Rocketbox: an den Füßen)
        g.scene.updateMatrixWorld(true);
        let minY = Infinity;
        g.scene.traverse((o) => { if ((o as THREE.Bone).isBone && /Foot|Toe0/.test(o.name)) minY = Math.min(minY, o.getWorldPosition(new THREE.Vector3()).y); });
        if (Number.isFinite(minY) && Math.abs(minY) > 0.2) {
          const box = new THREE.Box3();
          g.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) { (o as THREE.Mesh).geometry.computeBoundingBox(); box.union((o as THREE.Mesh).geometry.boundingBox!.clone().applyMatrix4(o.matrixWorld)); } });
          const wrap = new THREE.Group(); wrap.name = g.scene.name;
          const inner = g.scene; inner.position.y -= box.min.y;
          wrap.add(inner);
          return wrap;
        }
        return g.scene;
      });
      this.cache.set(file, p);
    }
    return p.then((s) => cloneSkinned(s) as THREE.Group);
  }
}

export function makePhone(): { mesh: THREE.Group; screen: THREE.Mesh } {
  const g = new THREE.Group();
  // etwas größer als echt (Traum), damit man den Bildschirm sieht; Rahmen in Titan
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.18, 0.009), new THREE.MeshStandardMaterial({ color: 0xb9bcc2, roughness: 0.25, metalness: 0.9 }));
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.172), new THREE.MeshBasicMaterial({ color: 0x111111, toneMapped: false }));
  screen.position.z = 0.0052;
  g.add(body, screen);
  return { mesh: g, screen };
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3(), _f = new THREE.Vector3(), _g = new THREE.Vector3();
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();

export class Person {
  root = new THREE.Group();
  model: THREE.Group;
  rig: Rig;
  pose: Pose = 'stand';
  facing = 0;            // rad um y, 0 = Blick nach +z
  speed = 0;
  phase = Math.random() * 10;
  route: THREE.Vector3[] | null = null;
  routeI = 0;
  walkSpeed = 1.25;
  phone: ReturnType<typeof makePhone> | null = null;
  phoneTarget = 0;
  head = new THREE.Object3D();  // Ankerpunkt über dem Kopf (Blasen, Stimme)
  mouth = new THREE.Object3D();
  busy = false;
  distToPlayer = 999;
  def: PersonDef;
  seatY = 0;
  /** ab dieser Entfernung unsichtbar (Innenräume: früher) */
  far = 85;
  chores: Chore[] | null = null;
  private cup: THREE.Mesh | null = null;
  choreI = 0;
  private choreT = 0;

  constructor(public id: string, model: THREE.Group) {
    this.def = DEFS[id]!;
    this.model = model;
    this.root.add(model);
    this.root.scale.setScalar(this.def.scale);
    this.rig = new Rig(model);
    this.rig.applyBuild(this.def.build);
    // Modell so drehen, dass seine Vorwärtsrichtung +z ist
    const f = this.rig.fwd.clone();
    model.rotation.y = Math.atan2(-f.x, f.z) + model.rotation.y;
    model.updateMatrixWorld(true);
    // Rig-Achsen neu bestimmen, nachdem gedreht wurde
    this.rig = new Rig(model);
    this.rig.applyBuild(this.def.build);
    this.root.add(this.head);
    this.rig.headBone().add(this.mouth);
    this.root.userData.person = this;
  }

  setPhone(on: boolean) {
    if (on && !this.phone) {
      // Handy hängt an der Wurzel und wird jedes Bild zwischen Hand und Fingern ausgerichtet (unabhängig vom Skelett-Typ)
      this.phone = makePhone();
      this.root.add(this.phone.mesh);
      this.phone.mesh.visible = false;
    }
    this.phoneTarget = on ? 1 : 0;
  }

  /** Handy in die rechte Hand: Längsachse entlang Hand→Finger, Bildschirm Richtung Gesicht */
  private placePhone() {
    const H = this.rig.handBone().getWorldPosition(_a), F = this.rig.fingerBone().getWorldPosition(_b), K = this.rig.headBone().getWorldPosition(_c);
    const y = _d.copy(F).sub(H).normalize();
    const c = _e.copy(H).addScaledVector(y, 0.05);
    const z = _f.copy(K).sub(c); z.addScaledVector(y, -z.dot(y)).normalize();
    const x = _g.crossVectors(y, z).normalize();
    c.addScaledVector(z, 0.02);
    _m.makeBasis(x, y, z);
    _q.setFromRotationMatrix(_m);
    this.root.updateMatrixWorld();
    const rq = this.root.getWorldQuaternion(_q2).invert();
    this.phone!.mesh.quaternion.copy(rq.multiply(_q));
    this.phone!.mesh.position.copy(this.root.worldToLocal(c));
    this.phone!.mesh.scale.setScalar(1 / this.root.scale.x);
  }

  place(x: number, z: number, face: number) {
    this.root.position.set(x, floorAt(x, z), z);
    this.facing = face;
    this.root.rotation.y = face;
  }

  /** Abläufe (Läden, Restaurants): zum nächsten Punkt gehen, dort verweilen, weiter */
  private doChores(dt: number) {
    const list = this.chores!;
    const c = list[this.choreI]!;
    const turn = (want: number, k: number) => { let da = want - this.facing; da = Math.atan2(Math.sin(da), Math.cos(da)); this.facing += da * Math.min(1, dt * k); };
    if (this.choreT > 0) {
      this.choreT -= dt;
      this.speed = Math.max(0, this.speed - dt * 6);
      if (c.face !== undefined) turn(c.face, 2.5);
      this.pose = c.pose ?? 'stand';
      // trinken und reden (Takt je Figur verschieden)
      const tt = performance.now() / 1000 + this.phase * 3;
      this.rig.sip = c.sip ? THREE.MathUtils.smoothstep(Math.sin(tt * 0.5), 0.45, 0.75) : 0;
      if (c.chat) { this.rig.talk = Math.sin(tt * 0.4) > 0.3 ? 0.45 + 0.25 * Math.sin(tt * 9) : 0; this.rig.gesture = 0.7; }
      if (c.sip && !this.cup) {
        this.cup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.09, 12), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }));
        this.cup.layers.set(2); this.root.add(this.cup);
      }
      if (this.cup) this.cup.visible = !!c.sip;
      if (this.choreT <= 0) {
        this.rig.look = null;
        this.rig.sip = 0; if (c.chat) this.rig.talk = 0;
        if (this.cup) this.cup.visible = false;
        if (c.phone) this.setPhone(false);
        this.choreI = (this.choreI + 1) % list.length;
      }
      return;
    }
    const dx = c.x - this.root.position.x, dz = c.z - this.root.position.z, d = Math.hypot(dx, dz);
    if (d < (c.dur > 0 ? 0.18 : 0.45)) {
      if (c.dur > 0) {
        this.choreT = c.dur * (0.7 + Math.random() * 0.6);
        this.speed = 0;
        this.rig.look = c.look ?? null;
        if (c.phone) this.setPhone(true);
      } else this.choreI = (this.choreI + 1) % list.length;
      return;
    }
    turn(Math.atan2(dx, dz), 4);
    const want = c.dur > 0 ? this.walkSpeed * Math.min(1, d / 0.9 + 0.25) : this.walkSpeed;
    this.speed += (want - this.speed) * Math.min(1, dt * 3);
    this.pose = 'walk';
  }

  update(dt: number, cam: THREE.Vector3, detail: number) {
    if (this.chores && !this.busy) this.doChores(dt);
    // Laufen entlang der Route
    else if (this.route && !this.busy) {
      const target = this.route[this.routeI]!;
      const dx = target.x - this.root.position.x, dz = target.z - this.root.position.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.6) this.routeI = (this.routeI + 1) % this.route.length;
      else {
        const want = Math.atan2(dx, dz);
        let da = want - this.facing; da = Math.atan2(Math.sin(da), Math.cos(da));
        this.facing += da * Math.min(1, dt * 3);
        this.speed += (this.walkSpeed - this.speed) * Math.min(1, dt * 2);
      }
    } else if (!this.chores || this.busy) this.speed += (0 - this.speed) * Math.min(1, dt * 4);
    if (this.speed > 0.02) {
      this.root.position.x += Math.sin(this.facing) * this.speed * dt;
      this.root.position.z += Math.cos(this.facing) * this.speed * dt;
      if (this.pose === 'stand' && !this.chores) this.pose = 'walk';
    } else if (this.pose === 'walk' && !this.route && !this.chores) this.pose = 'stand';
    if (this.chores && this.busy && this.pose === 'walk') this.pose = 'stand';
    if (this.route && this.busy && this.pose === 'walk') this.pose = 'stand';
    if (this.route && !this.busy) this.pose = this.pose === 'jog' || this.pose === 'ride' ? this.pose : 'walk';
    const gy = floorAt(this.root.position.x, this.root.position.z) + this.seatY;
    this.root.position.y += (gy - this.root.position.y) * Math.min(1, dt * 10);
    this.root.rotation.y = this.facing;
    this.phase += dt * (this.speed / (this.pose === 'jog' ? 1.1 : 0.7)) * Math.PI;

    // Handy einblenden
    if (this.phone) {
      this.rig.phone += (this.phoneTarget - this.rig.phone) * Math.min(1, dt * 3);
      this.phone.mesh.visible = this.rig.phone > 0.5;
    }
    this.distToPlayer = Math.hypot(cam.x - this.root.position.x, cam.z - this.root.position.z);
    if (detail > 0) {
      this.root.updateMatrixWorld(true);
      this.rig.update(dt * detail, this.pose, this.speed, this.phase); // detail = Bilder seit der letzten Animation
    }
    if (this.phone?.mesh.visible) this.placePhone();
    if (this.cup?.visible) {
      // Tasse aufrecht in der rechten Hand
      const H = this.rig.handBone().getWorldPosition(_a), F = this.rig.fingerBone().getWorldPosition(_b);
      const c = _c.copy(H).lerp(F, 0.6);
      this.root.updateMatrixWorld();
      this.cup.position.copy(this.root.worldToLocal(c));
      this.cup.rotation.set(0, 0, 0);
      this.cup.scale.setScalar(1 / this.root.scale.x);
    }
    // Kopfanker: knapp über dem Kopf
    const hp = this.rig.headBone().getWorldPosition(new THREE.Vector3());
    this.head.position.copy(this.root.worldToLocal(hp.add(new THREE.Vector3(0, 0.32, 0))));
  }
}
