// Prozedurale Animation für das Rocketbox-Skelett (Bip01). Statt fertiger Clips werden Knochen jede Frame auf Zielrichtungen
// im Körperraum ausgerichtet ("aim"): unabhängig von den lokalen Achsen des Skeletts, deshalb robust für alle Figuren.
import * as THREE from 'three';

export type Pose = 'stand' | 'walk' | 'jog' | 'sit' | 'lean' | 'wheel' | 'work' | 'reach' | 'ride';

const B = {
  pelvis: 'Bip01_Pelvis', spine: 'Bip01_Spine', spine1: 'Bip01_Spine1', spine2: 'Bip01_Spine2', neck: 'Bip01_Neck', head: 'Bip01_Head',
  lClav: 'Bip01_L_Clavicle', lUp: 'Bip01_L_UpperArm', lFore: 'Bip01_L_Forearm', lHand: 'Bip01_L_Hand', lFing: 'Bip01_L_Finger2',
  rClav: 'Bip01_R_Clavicle', rUp: 'Bip01_R_UpperArm', rFore: 'Bip01_R_Forearm', rHand: 'Bip01_R_Hand', rFing: 'Bip01_R_Finger2',
  lThigh: 'Bip01_L_Thigh', lCalf: 'Bip01_L_Calf', lFoot: 'Bip01_L_Foot', lToe: 'Bip01_L_Toe0',
  rThigh: 'Bip01_R_Thigh', rCalf: 'Bip01_R_Calf', rFoot: 'Bip01_R_Foot', rToe: 'Bip01_R_Toe0',
} as const;
type BoneKey = keyof typeof B;

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _m = new THREE.Matrix4();
const UP = new THREE.Vector3(0, 1, 0);

/** Richtung im Körperraum: x = rechts der Figur, y = oben, z = vorne */
function dir(x: number, y: number, z: number) { return new THREE.Vector3(x, y, z).normalize(); }
function rotX(v: THREE.Vector3, a: number) { const c = Math.cos(a), s = Math.sin(a); return new THREE.Vector3(v.x, v.y * c - v.z * s, v.y * s + v.z * c); }

export class Rig {
  bones = {} as Record<BoneKey, THREE.Bone>;
  rest = new Map<THREE.Bone, THREE.Quaternion>();
  restPelvisY = 0;
  restPos = new Map<THREE.Bone, THREE.Vector3>();
  /** Körperraum → Welt (Drehung des Figuren-Wurzelobjekts) */
  root: THREE.Object3D;
  mesh: THREE.SkinnedMesh | null = null;
  morph: Record<string, number> = {};
  /** Ausrichtung der Figur ermittelt aus dem Skelett: Vorwärts im Körperraum */
  fwd = new THREE.Vector3(0, 0, 1);
  right = new THREE.Vector3(1, 0, 0);
  build = 1;
  t = Math.random() * 100;
  blink = 2 + Math.random() * 3;
  talk = 0;          // 0…1 Mundöffnung (aus Lautstärke)
  phone = 0;         // 0…1 Handy in der Hand
  look: THREE.Vector3 | null = null; // Weltpunkt, auf den der Kopf schaut
  gesture = 0;
  sip = 0;           // 0…1 Tasse zum Mund (rechte Hand)

  constructor(root: THREE.Object3D) {
    this.root = root;
    root.traverse((o) => {
      if ((o as THREE.Bone).isBone) {
        const k = (Object.keys(B) as BoneKey[]).find((key) => B[key] === o.name);
        if (k) this.bones[k] = o as THREE.Bone;
        this.rest.set(o as THREE.Bone, o.quaternion.clone());
        this.restPos.set(o as THREE.Bone, o.position.clone());
      }
      if ((o as THREE.SkinnedMesh).isSkinnedMesh && !this.mesh) this.mesh = o as THREE.SkinnedMesh;
    });
    if (this.mesh?.morphTargetDictionary) for (const [k, v] of Object.entries(this.mesh.morphTargetDictionary)) this.morph[k] = v;
    // Körperachsen aus der Ruhepose: rechts = Richtung linke→rechte Hüfte, vorne = rechts × oben
    root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
    const l = this.bones.lThigh.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
    const r = this.bones.rThigh.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
    this.right.copy(r).sub(l).setY(0).normalize();
    this.fwd.crossVectors(this.right, UP).normalize().negate();
    // vorne ist dort, wo die Zehen hinzeigen
    const toe = this.bones.lToe.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv), foot = this.bones.lFoot.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
    if (toe.sub(foot).dot(this.fwd) < 0) this.fwd.negate();
    this.right.crossVectors(UP, this.fwd).negate().normalize();
    this.restPelvisY = this.bones.pelvis.position.y;
    this.nose = (root.getObjectByName('Bip01_MNose') as THREE.Bone) ?? null;
    const toBody = (a: THREE.Object3D, b: THREE.Object3D) => {
      const v = b.getWorldPosition(new THREE.Vector3()).sub(a.getWorldPosition(new THREE.Vector3())).transformDirection(inv);
      return new THREE.Vector3(v.dot(this.right), v.y, v.dot(this.fwd)).normalize();
    };
    this.neckRest = toBody(this.bones.neck, this.bones.head);
    if (this.nose) this.noseRest = toBody(this.bones.head, this.nose);
  }
  nose: THREE.Bone | null = null;
  neckRest = new THREE.Vector3(0, 1, 0);
  noseRest = new THREE.Vector3(0, 0, 1);

  /** Körperraum-Richtung (x rechts, y oben, z vorne) in Weltrichtung */
  private body(v: THREE.Vector3, out = new THREE.Vector3()) {
    out.copy(this.right).multiplyScalar(v.x).addScaledVector(UP, v.y).addScaledVector(this.fwd, v.z);
    return out.transformDirection(this.root.matrixWorld);
  }

  /** Knochen so drehen, dass (Knochen → Kind) in Weltrichtung zeigt; w = Gewicht */
  private aim(bone: THREE.Bone, child: THREE.Bone, worldDir: THREE.Vector3, w = 1) {
    bone.updateWorldMatrix(true, false);
    const a = bone.getWorldPosition(_v), b = child.getWorldPosition(_v2);
    const cur = b.sub(a).normalize();
    _q.setFromUnitVectors(cur, worldDir.clone().normalize());
    if (w < 1) _q.slerp(_q2.identity(), 1 - w);
    // Weltdrehung in lokale Drehung umrechnen
    const parentQ = bone.parent!.getWorldQuaternion(new THREE.Quaternion());
    const boneQ = bone.getWorldQuaternion(new THREE.Quaternion());
    const newWorld = _q.multiply(boneQ);
    bone.quaternion.copy(parentQ.invert().multiply(newWorld));
    bone.updateWorldMatrix(false, true);
  }

  /** zusätzliche Drehung um eine Weltachse (z. B. Wirbelsäule beugen) */
  private turn(bone: THREE.Bone, axisWorld: THREE.Vector3, angle: number) {
    bone.updateWorldMatrix(true, false);
    const parentQ = bone.parent!.getWorldQuaternion(new THREE.Quaternion());
    const boneQ = bone.getWorldQuaternion(new THREE.Quaternion());
    _q.setFromAxisAngle(axisWorld.clone().normalize(), angle);
    bone.quaternion.copy(parentQ.invert().multiply(_q.multiply(boneQ)));
    bone.updateWorldMatrix(false, true);
  }

  private setMorph(name: string, v: number) {
    const i = this.morph[name];
    if (i !== undefined && this.mesh?.morphTargetInfluences) this.mesh.morphTargetInfluences[i] = v;
  }

  /** Statur: Breite von Becken/Rumpf/Oberschenkeln (Kinder heben das wieder auf) */
  applyBuild(build: string) {
    const s = { slim: 0.94, average: 1, athletic: 1.03, curvy: 1.1, heavy: 1.2 }[build] ?? 1;
    this.build = s;
    if (s === 1) return;
    const widen = (b: THREE.Bone, k: number, child?: THREE.Bone) => {
      // Knochenlänge liegt bei Bip01 auf der lokalen x-Achse
      b.scale.set(1, k, k);
      if (child) child.scale.set(1, 1 / k, 1 / k);
    };
    widen(this.bones.spine1, s, this.bones.spine2);
    widen(this.bones.spine, 1 + (s - 1) * 0.8);
    widen(this.bones.pelvis, 1 + (s - 1) * 0.7);
    for (const k of ['lThigh', 'rThigh'] as const) widen(this.bones[k], 1 + (s - 1) * 0.9, k === 'lThigh' ? this.bones.lCalf : this.bones.rCalf);
    for (const k of ['lUp', 'rUp'] as const) widen(this.bones[k], 1 + (s - 1) * 0.6, k === 'lUp' ? this.bones.lFore : this.bones.rFore);
    widen(this.bones.neck, 1, this.bones.head);
  }

  update(dt: number, pose: Pose, speed: number, phase: number) {
    this.t += dt;
    for (const [b, q] of this.rest) b.quaternion.copy(q);
    this.bones.pelvis.position.copy(this.restPos.get(this.bones.pelvis)!);
    this.root.updateMatrixWorld(true);
    const bd = (x: number, y: number, z: number) => this.body(dir(x, y, z));
    const t = this.t;
    const breathe = Math.sin(t * 1.6) * 0.012;

    // ── Beine ──
    let swing = 0, lift = 0;
    if (pose === 'walk' || pose === 'jog') {
      const amp = pose === 'jog' ? 0.62 : 0.42 * Math.min(1, speed / 1.2 + 0.3);
      swing = Math.sin(phase) * amp;
      lift = pose === 'jog' ? 0.9 : 0.55;
    }
    const pelvisY = this.restPelvisY;
    if (pose === 'sit' || pose === 'wheel') {
      for (const [th, ca, ft, toe, side] of [[this.bones.lThigh, this.bones.lCalf, this.bones.lFoot, this.bones.lToe, -1], [this.bones.rThigh, this.bones.rCalf, this.bones.rFoot, this.bones.rToe, 1]] as const) {
        this.aim(th, ca, bd(side * 0.12, -0.05, 1));
        this.aim(ca, ft, bd(side * 0.03, -1, 0.12));
        this.aim(ft, toe, bd(0, -0.15, 1));
      }
    } else {
      const legs = [[this.bones.lThigh, this.bones.lCalf, this.bones.lFoot, this.bones.lToe, 1], [this.bones.rThigh, this.bones.rCalf, this.bones.rFoot, this.bones.rToe, -1]] as const;
      for (const [th, ca, ft, toe, sgn] of legs) {
        const a = swing * sgn;
        const back = Math.max(0, -Math.sin(phase * sgn > 0 ? phase : phase + Math.PI)); // Schwungbein
        const thighDir = rotX(new THREE.Vector3(0, -1, 0), pose === 'ride' ? (sgn > 0 ? 0.16 : -0.1) : -a); // Scooter: ein Fuß vorn, einer hinten
        this.aim(th, ca, this.body(thighDir.add(new THREE.Vector3(sgn * -0.02, 0, 0)).normalize()));
        const knee = pose === 'stand' || pose === 'lean' || pose === 'work' || pose === 'reach' ? 0.04 : pose === 'ride' ? 0.14 : 0.1 + back * lift;
        this.aim(ca, ft, this.body(rotX(new THREE.Vector3(0, -1, 0), -a + knee).normalize()));
        this.aim(ft, toe, bd(0, -0.25 + Math.max(0, a) * 0.3, 1));
      }
    }
    // Becken: wippen beim Gehen, sinken beim Sitzen
    const bob = pose === 'walk' ? Math.abs(Math.cos(phase)) * 1.6 : pose === 'jog' ? Math.abs(Math.cos(phase)) * 3.5 : 0;
    // Becken in Weltmetern verschieben (Rocketbox: cm unter Wurzel 0,01; MPFB: Meter) → in den Raum des Elternknochens umrechnen
    void pelvisY;
    const dy = pose === 'sit' || pose === 'wheel' ? 0 : (bob - 1.0) * 0.01;
    if (dy !== 0) {
      const par = this.bones.pelvis.parent!;
      const s = par.getWorldScale(_v).y / this.root.getWorldScale(_v2).y; // Elternmaßstab relativ zur Figur
      _q.copy(par.getWorldQuaternion(_q)).invert();
      const off = _v.set(0, dy / s, 0).applyQuaternion(_q2.copy(this.root.getWorldQuaternion(_q2))).applyQuaternion(_q);
      this.bones.pelvis.position.add(off);
    }

    // ── Oberkörper ──
    const lean = pose === 'jog' ? 0.12 : pose === 'walk' ? 0.04 : pose === 'lean' ? -0.05 : 0;
    const twist = swing * 0.25;
    this.turn(this.bones.spine, this.body(new THREE.Vector3(1, 0, 0)), lean + breathe);
    this.turn(this.bones.spine1, this.body(new THREE.Vector3(0, 1, 0)), twist);
    this.turn(this.bones.spine2, this.body(new THREE.Vector3(1, 0, 0)), breathe * 1.5 + this.phone * 0.08);

    // ── Arme ──
    const armSwing = pose === 'walk' ? swing * 0.7 : pose === 'jog' ? swing * 0.9 : 0;
    const arms = [[this.bones.lUp, this.bones.lFore, this.bones.lHand, this.bones.lFing, -1], [this.bones.rUp, this.bones.rFore, this.bones.rHand, this.bones.rFing, 1]] as const;
    for (const [up, fore, hand, fing, side] of arms) {
      const a = -armSwing * (side === -1 ? 1 : -1);
      const isPhoneArm = side === 1 && this.phone > 0;
      if (pose === 'wheel' || pose === 'sit') {
        this.aim(up, fore, bd(side * 0.22, -0.8, 0.3));
        this.aim(fore, hand, bd(side * 0.05, -0.25, 1));
      } else if (pose === 'work') {
        // Hände auf Arbeitshöhe vor dem Körper (Theke, Kasse, Kaffeemaschine), kleine ruhige Bewegungen
        const wv = Math.sin(t * 2.1 + side * 1.9) * 0.14, wx = Math.cos(t * 1.4 + side) * 0.1;
        this.aim(up, fore, bd(side * 0.2, -0.92, 0.32));
        this.aim(fore, hand, bd(side * -0.22 + wx, -0.3 + wv, 1));
      } else if (pose === 'ride') {
        // Hände am Lenker: Oberarme nach vorn-unten, Unterarme waagrecht nach vorn
        this.aim(up, fore, bd(side * 0.22, -0.72, 0.62));
        this.aim(fore, hand, bd(side * -0.05, -0.12, 1));
      } else if (pose === 'reach' && side === 1) {
        // rechte Hand greift ins Regal (Schulterhöhe), langsam vor und zurück
        const r = 0.5 + 0.5 * Math.sin(t * 0.8);
        this.aim(up, fore, bd(0.22, -0.35 + r * 0.45, 1));
        this.aim(fore, hand, bd(0.08, -0.05 + r * 0.35, 1));
      } else {
        const g = Math.sin(t * 1.3 + side) * 0.02;
        this.aim(up, fore, this.body(rotX(new THREE.Vector3(side * 0.16, -1, 0), a + g).normalize()));
        const elbow = pose === 'jog' ? 1.35 : 0.18 + Math.max(0, a) * 0.5;
        this.aim(fore, hand, this.body(rotX(new THREE.Vector3(side * 0.08, -1, 0), a + elbow).normalize()));
      }
      // kleine Gesten beim Sprechen
      if (this.talk > 0.05 && side === -1 && pose !== 'jog') {
        // dezente Geste: Unterarm leicht nach vorn-oben, Oberarm bleibt am Körper
        const gx = Math.sin(t * 2.1) * 0.12 * this.gesture;
        this.aim(up, fore, bd(side * 0.12, -0.97, 0.18), 0.6 * this.gesture);
        this.aim(fore, hand, bd(side * 0.1 + gx, -0.35, 0.95), 0.45 * this.gesture);
      }
      if (isPhoneArm) {
        // Handy vor die Brust, Unterarm schräg nach oben
        // Handy höher vor der Brust, Bildschirm leicht nach außen gedreht (damit man ihn von vorn sieht)
        this.aim(up, fore, bd(side * 0.2, -0.88, 0.4), this.phone);
        this.aim(fore, hand, bd(-0.3, 0.62, 0.72), this.phone);
        this.aim(hand, fing, bd(-0.25, 0.55, 0.3), this.phone * 0.8);
      } else if (side === 1 && this.sip > 0.01) {
        // Tasse zum Mund: Oberarm nach vorn, Unterarm hoch zum Kinn
        this.aim(up, fore, bd(0.12, -0.5, 0.86), this.sip);
        this.aim(fore, hand, bd(-0.62, 0.78, 0.05), this.sip);
        this.aim(hand, fing, bd(-0.4, 0.3, 0.8), this.sip * 0.8);
      } else {
        this.aim(hand, fing, bd(side * 0.05, -1, 0.15), 0.7);
      }
    }

    // ── Kopf ── (Blickrichtung im Körperraum, dann Hals 40 %, Kopf über Kopf→Nase ausrichten)
    let lookBody = new THREE.Vector3(0, -0.04 - this.phone * 0.62, 1).normalize();
    if (this.look && this.phone < 0.5) {
      const hp = this.bones.head.getWorldPosition(new THREE.Vector3());
      const to = this.look.clone().sub(hp).normalize();
      const inv = this.root.getWorldQuaternion(new THREE.Quaternion()).invert();
      const tw = to.applyQuaternion(inv); // in Wurzelraum
      const lb = new THREE.Vector3(tw.dot(this.right), tw.y, tw.dot(this.fwd));
      if (lb.z > 0.15) lookBody = lb.lerp(new THREE.Vector3(0, 0, 1), 0.1).normalize();
    }
    const rotq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), lookBody);
    const neckBody = this.neckRest.clone().applyQuaternion(new THREE.Quaternion().slerp(rotq, 0.4));
    this.aim(this.bones.neck, this.bones.head, this.body(neckBody));
    if (this.nose) this.aim(this.bones.head, this.nose, this.body(this.noseRest.clone().applyQuaternion(rotq)));

    // ── Gesicht ──
    this.blink -= dt;
    let bl = 0;
    if (this.blink < 0.12) bl = Math.sin((Math.max(0, this.blink) / 0.12) * Math.PI);
    if (this.blink <= 0) this.blink = 2 + Math.random() * 4;
    this.setMorph('AK_09_EyeBlinkLeft', bl); this.setMorph('AK_10_EyeBlinkRight', bl);
    const m = this.talk;
    const vow = (Math.sin(t * 9.0) + 1) / 2;
    this.setMorph('AA_VI_10_aa', m * (0.35 + vow * 0.45));
    this.setMorph('AA_VI_13_O', m * (1 - vow) * 0.35);
    this.setMorph('AA_VI_11_E', m * vow * 0.25);
    this.setMorph('AK_44_MouthSmileLeft', 0.18); this.setMorph('AK_45_MouthSmileRight', 0.18);
  }

  handBone(): THREE.Bone { return this.bones.rHand; }
  fingerBone(): THREE.Bone { return this.bones.rFing; }
  headBone(): THREE.Bone { return this.bones.head; }
}
