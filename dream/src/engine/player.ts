// First-Person-Steuerung: Maus (Pointer Lock), WASD/Pfeile, Shift = laufen, Leertaste = springen. Kollision mit Gebäuden, Figuren, See und Rand.
import * as THREE from 'three';
import { ground } from '../world/terrain';
import { BUILDINGS, BOUNDS, LAKE, rotX, rotZ } from '../world/layout';

export const EYE = 1.62;

export interface Collider { x: number; z: number; r: number; }

export class Player {
  pos = new THREE.Vector3();
  yaw = 0;
  pitch = -0.05;
  vel = new THREE.Vector3();
  speed = 0; // aktuelle Gehgeschwindigkeit (für Körper und Kopfwippen)
  stride = 0; // Schrittphase
  locked = false;
  enabled = false;
  private keys = new Set<string>();
  private bob = 0;
  dynamic: Collider[] = [];
  /** Innenräume: gedrehte Rechtecke (Wände, Theken, Regale), nur geprüft, wenn man in der Nähe ist */
  obstacles: { x: number; z: number; r: number; boxes: { x: number; z: number; rot: number; w: number; d: number }[] }[] = [];
  /** wird gesetzt, solange das Handy offen ist – dann keine Bewegung */
  frozen = false;
  /** wird gemeldet, wenn man gegen eine Grenze läuft (z. B. ins Wasser) */
  onBlocked: (what: 'lake', at: THREE.Vector3) => void = () => {};
  /** begehbare Flächen über dem Gelände (Steg): Höhe oder null */
  walkable: (x: number, z: number) => number | null = () => null;
  private pressing = 0;
  private dt = 1 / 60;
  private want = new THREE.Vector3();
  /** Sprung: senkrechte Geschwindigkeit, ob man in der Luft ist, Landedelle der Kamera */
  vy = 0;
  airborne = false;
  private jumpQueued = 0;
  private land = 0;

  constructor(private camera: THREE.PerspectiveCamera, private dom: HTMLElement) {
    addEventListener('keydown', this.onKey);
    addEventListener('keyup', this.onKey);
    addEventListener('blur', this.onBlur);
    document.addEventListener('mousemove', this.onMouse);
    document.addEventListener('pointerlockchange', this.onLock);
  }

  dispose() {
    removeEventListener('keydown', this.onKey);
    removeEventListener('keyup', this.onKey);
    removeEventListener('blur', this.onBlur);
    document.removeEventListener('mousemove', this.onMouse);
    document.removeEventListener('pointerlockchange', this.onLock);
    if (document.pointerLockElement) document.exitPointerLock();
  }

  lock() { if (!this.locked) this.dom.requestPointerLock?.(); }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }

  private onLock = () => { this.locked = document.pointerLockElement === this.dom; if (!this.locked) this.keys.clear(); };
  private onBlur = () => this.keys.clear();
  private onKey = (e: KeyboardEvent) => {
    const k = e.code;
    if (!['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'Space'].includes(k)) return;
    if (k === 'Space' && e.type === 'keydown' && !e.repeat) this.jumpQueued = 0.15; // kurz vor der Landung gedrückt zählt auch
    if (e.type === 'keydown') this.keys.add(k); else this.keys.delete(k);
    if (this.enabled) e.preventDefault();
  };
  private onMouse = (e: MouseEvent) => {
    if (!this.locked || this.frozen) return;
    this.yaw -= e.movementX * 0.0021;
    this.pitch -= e.movementY * 0.0021;
    this.pitch = Math.max(-1.45, Math.min(1.2, this.pitch));
  };

  update(dt: number) {
    this.dt = dt;
    const k = this.keys;
    const f = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
    const s = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    const run = k.has('ShiftLeft') || k.has('ShiftRight');
    const want = new THREE.Vector3();
    if (this.enabled && !this.frozen && (f || s)) {
      const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
      // Kamera blickt in −z bei yaw 0
      want.set(-sin * f + cos * s, 0, -cos * f - sin * s).normalize().multiplyScalar(run ? 5.2 : 2.3);
    }
    this.want.copy(want);
    // weiches Anfahren und Bremsen
    // in der Luft lenkt man kaum (Schwung bleibt erhalten)
    const a = 1 - Math.exp(-dt * (this.airborne ? 0.8 : want.lengthSq() > 0 ? 6 : 9));
    this.vel.lerp(want, a);
    const next = this.pos.clone().addScaledVector(this.vel, dt);
    this.collide(next);
    const moved = Math.hypot(next.x - this.pos.x, next.z - this.pos.z);
    this.pos.x = next.x; this.pos.z = next.z;
    this.speed = dt > 0 ? moved / dt : 0;
    this.stride += moved / 0.75 * Math.PI; // ein Schritt ≈ 0,75 m
    const deck = this.walkable(this.pos.x, this.pos.z);
    const gy = deck ?? ground(this.pos.x, this.pos.z);
    // Springen: etwas leichter als in echt, es ist ja ein Traum (≈ 0,8 m hoch, ≈ 0,9 s in der Luft)
    const G = 7.5;
    this.jumpQueued = Math.max(0, this.jumpQueued - dt);
    if (this.jumpQueued > 0 && !this.airborne && this.enabled && !this.frozen) {
      this.jumpQueued = 0;
      this.airborne = true;
      this.vy = 3.5;
      this.pos.y = Math.max(this.pos.y, gy);
    }
    if (this.airborne) {
      this.vy -= G * dt;
      this.pos.y += this.vy * dt;
      if (this.pos.y <= gy && this.vy < 0) {
        this.land = Math.min(1, -this.vy / 4.5); // Kamera federt beim Aufkommen kurz ein
        this.pos.y = gy; this.vy = 0; this.airborne = false;
      }
    } else this.pos.y += (gy - this.pos.y) * Math.min(1, dt * 14);
    this.land = Math.max(0, this.land - dt * 3.2);
    const dip = Math.sin(Math.min(1, 1 - this.land) * Math.PI) * this.land * 0.09;

    // Kopf wippt leicht beim Gehen
    const target = this.airborne ? 0 : Math.min(1, this.speed / 2.3);
    this.bob += (target - this.bob) * Math.min(1, dt * 6);
    const bobY = Math.abs(Math.sin(this.stride)) * 0.045 * this.bob;
    const bobX = Math.sin(this.stride) * 0.018 * this.bob;
    this.camera.position.set(this.pos.x + Math.cos(this.yaw) * bobX, this.pos.y + EYE + bobY - 0.03 * this.bob - dip, this.pos.z - Math.sin(this.yaw) * bobX);
    this.camera.rotation.set(this.pitch, this.yaw, Math.sin(this.stride) * 0.004 * this.bob, 'YXZ');
  }

  private collide(p: THREE.Vector3) {
    const R = 0.38;
    p.x = Math.max(BOUNDS.minX, Math.min(BOUNDS.maxX, p.x));
    p.z = Math.max(BOUNDS.minZ, Math.min(BOUNDS.maxZ, p.z));
    const push = (b: { x: number; z: number; rot: number; w: number; d: number }) => {
      const dx = p.x - b.x, dz = p.z - b.z;
      const lx = rotX(dx, dz, -b.rot), lz = rotZ(dx, dz, -b.rot);
      const hw = b.w / 2 + R, hd = b.d / 2 + R;
      if (Math.abs(lx) < hw && Math.abs(lz) < hd) {
        const px = hw - Math.abs(lx), pz = hd - Math.abs(lz);
        let nx = lx, nz = lz;
        if (px < pz) nx = Math.sign(lx) * hw; else nz = Math.sign(lz) * hd;
        // zurück in Weltkoordinaten (Inverse von rotX/rotZ mit −rot)
        p.x = b.x + rotX(nx, nz, b.rot);
        p.z = b.z + rotZ(nx, nz, b.rot);
      }
    };
    for (const b of BUILDINGS) if (!b.open) push(b);
    for (const o of this.obstacles) if (Math.abs(p.x - o.x) < o.r && Math.abs(p.z - o.z) < o.r) for (const b of o.boxes) push(b);
    for (const c of this.dynamic) {
      const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), m = c.r + R;
      if (d < m && d > 1e-4) { p.x = c.x + (dx / d) * m; p.z = c.z + (dz / d) * m; }
    }
    // nicht ins Wasser: weich an der Uferlinie entlanggleiten (außer auf dem Steg)
    const B = 1.035;
    const ld = Math.hypot((p.x - LAKE.x) / LAKE.rx, (p.z - LAKE.z) / LAKE.rz);
    if (ld < B && this.walkable(p.x, p.z) === null) {
      const k = B / ld;
      p.x = LAKE.x + (p.x - LAKE.x) * k; p.z = LAKE.z + (p.z - LAKE.z) * k;
      // Normale nach außen; läuft man aufs Wasser zu, nimmt die Geschwindigkeit dorthin weich ab
      const nx = (p.x - LAKE.x) / (LAKE.rx * LAKE.rx), nz = (p.z - LAKE.z) / (LAKE.rz * LAKE.rz), nl = Math.hypot(nx, nz) || 1;
      const into = -(this.vel.x * nx + this.vel.z * nz) / nl;
      if (into > 0) { this.vel.x += (nx / nl) * into; this.vel.z += (nz / nl) * into; }
      // gemeldet wird nach der Absicht (Taste Richtung Wasser), nicht nach der schon gebremsten Geschwindigkeit
      const intent = -(this.want.x * nx + this.want.z * nz) / nl;
      if (intent > 0.8) { this.pressing += this.dt; if (this.pressing > 0.25) { this.pressing = 0; this.onBlocked('lake', p.clone()); } }
    } else if (this.want.lengthSq() < 0.01) this.pressing = 0; // erst zurücksetzen, wenn man loslässt
    else this.pressing = Math.max(0, this.pressing - this.dt * 0.2);
  }
}
