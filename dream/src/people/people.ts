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
            m.frustumCulled = false; // Skinned-Bounding-Box stimmt bei geänderter Pose nicht
            for (const mat of (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshStandardMaterial[]) {
              mat.envMapIntensity = 0.7;
              if (mat.name.includes('opacity')) { mat.alphaTest = 0.45; mat.transparent = false; mat.side = THREE.DoubleSide; mat.alphaToCoverage = false; }
              if (mat.roughness !== undefined) mat.roughness = Math.max(mat.roughness, 0.55);
            }
          }
        });
        return g.scene;
      });
      this.cache.set(file, p);
    }
    return p.then((s) => cloneSkinned(s) as THREE.Group);
  }
}

export function makePhone(): { mesh: THREE.Group; screen: THREE.Mesh } {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.152, 0.009), new THREE.MeshStandardMaterial({ color: 0x1b1c20, roughness: 0.3, metalness: 0.7 }));
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.066, 0.145), new THREE.MeshBasicMaterial({ color: 0x111111, toneMapped: false }));
  screen.position.z = 0.0052;
  g.add(body, screen);
  return { mesh: g, screen };
}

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
      this.phone = makePhone();
      const hand = this.rig.handBone();
      // Hand liegt unter einer Wurzel mit Maßstab 0,01 → Handy in cm-Einheiten
      this.phone.mesh.scale.setScalar(100);
      this.phone.mesh.position.set(9, 2.5, -1.2);
      this.phone.mesh.rotation.set(0, Math.PI / 2, Math.PI / 2);
      hand.add(this.phone.mesh);
      this.phone.mesh.visible = false;
    }
    this.phoneTarget = on ? 1 : 0;
  }

  place(x: number, z: number, face: number) {
    this.root.position.set(x, ground(x, z), z);
    this.facing = face;
    this.root.rotation.y = face;
  }

  update(dt: number, cam: THREE.Vector3, detail: number) {
    // Laufen entlang der Route
    if (this.route && !this.busy) {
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
    } else this.speed += (0 - this.speed) * Math.min(1, dt * 4);
    if (this.speed > 0.02) {
      this.root.position.x += Math.sin(this.facing) * this.speed * dt;
      this.root.position.z += Math.cos(this.facing) * this.speed * dt;
      if (this.pose === 'stand') this.pose = 'walk';
    } else if (this.pose === 'walk' && !this.route) this.pose = 'stand';
    if (this.route && this.busy && this.pose === 'walk') this.pose = 'stand';
    if (this.route && !this.busy) this.pose = this.pose === 'jog' ? 'jog' : 'walk';
    const gy = ground(this.root.position.x, this.root.position.z) + this.seatY;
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
      this.rig.update(dt, this.pose, this.speed, this.phase);
    }
    // Kopfanker: knapp über dem Kopf
    const hp = this.rig.headBone().getWorldPosition(new THREE.Vector3());
    this.head.position.copy(this.root.worldToLocal(hp.add(new THREE.Vector3(0, 0.32, 0))));
  }
}
