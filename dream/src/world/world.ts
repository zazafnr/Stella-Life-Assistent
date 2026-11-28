// Die laufende Welt: Hauptschleife, Figuren und Szenarien, Statisten, Tiere, Verkehr, Ton-Zonen, Handy, Aufwachen.
import * as THREE from 'three';
import type { Gfx } from '../engine/renderer';
import type { Overlay } from '../ui/overlay';
import { Lids, tween, wait, ease, blurPage } from '../ui/transitions';
import type { Player } from '../engine/player';
import type { SkyRig } from './sky';
import type { Grass } from './grass';
import type { Trees } from './trees';
import { Audio, type Zone } from '../engine/audio';
import { ShootingStars } from '../fx/star';
import { Director } from '../scenes/director';
import { PeopleLoader, Person } from '../people/people';
import { Phone } from '../ui/phone';
import { installBubbleCss } from '../ui/bubbles';
import { LAKE, PATHS, PLAZAS } from './layout';
import { Traffic } from './traffic';
import { Birds } from './birds';
import { createProps } from './props';
import { PlayerBody } from '../engine/body';

export interface WorldOptions {
  gfx: Gfx; ov: Overlay; lids: Lids; player: Player; sky: SkyRig; grass: Grass; trees: Trees; base: string; district: 'park' | 'school';
  exit: (reason: 'get-stella' | 'back') => Promise<void>;
}

const URLS = { life: 'https://stella.evolsior.com/?guest=1&embed=dream', students: 'https://students.stella.evolsior.com/?guest=1&embed=dream' };

export class World {
  audio: Audio;
  stars: ShootingStars;
  director: Director;
  phone: Phone;
  extras: Person[] = [];
  traffic: Traffic;
  birds: Birds;
  body: PlayerBody | null = null;
  onGetStella: () => void = () => void this.o.exit('get-stella');
  private running = false;
  private last = 0;
  private t = 0;
  private fpsAcc = 0; private fpsN = 0; private lowFrames = 0;
  private raf = 0;

  constructor(private o: WorldOptions) {
    const { gfx, ov } = o;
    installBubbleCss();
    this.audio = new Audio(gfx.camera, gfx.scene);
    this.audio.birdSpots = o.trees.colliders.filter((_, i) => i % 3 === 0).map((c) => new THREE.Vector3(c.x, 0, c.z));
    this.stars = new ShootingStars(gfx.scene);
    this.director = new Director(gfx.scene, gfx.camera, ov.bubbles, this.audio, this.stars, o.base);
    this.phone = new Phone(ov.root, {
      edition: o.district === 'school' ? 'students' : 'life', urls: URLS,
      onOpen: () => { o.player.frozen = true; o.player.unlock(); ov.cross.style.opacity = '0'; },
      onClose: () => { o.player.frozen = false; ov.cross.style.opacity = '1'; this.showClickHint(); },
      onGetStella: () => this.onGetStella(),
    });
    this.traffic = new Traffic(gfx.scene, this.audio);
    this.birds = new Birds(gfx.scene);
    ov.canvas.addEventListener('click', () => { if (!this.phone.open) { o.player.lock(); void this.audio.resume(); } });
    addEventListener('keydown', this.onKey);
    addEventListener('resize', this.onResize);
    document.addEventListener('pointerlockchange', this.onLock);
  }

  private onKey = (e: KeyboardEvent) => {
    if (!this.running) return;
    if (e.code === 'KeyP' || e.code === 'Tab') { e.preventDefault(); this.phone.toggle(); }
    if (e.code === 'Escape' && this.phone.open) this.phone.hide();
  };
  private onResize = () => { this.o.gfx.resize(); this.o.lids.resize(); };
  private onLock = () => { if (this.o.player.locked) this.o.ov.click.style.opacity = '0'; else if (!this.phone.open && this.running) this.showClickHint(); };

  showClickHint() { if (!this.o.player.locked) this.o.ov.click.style.opacity = '1'; }
  openPhone() { this.phone.show(); }

  async load(onProgress: (p: number) => void) {
    const loader = new PeopleLoader(this.o.base);
    const scene = this.o.gfx.scene;
    scene.add(createProps(this.o.base));
    this.body = new PlayerBody(this.o.gfx.camera, scene);
    await this.body.load(this.o.base).catch((e) => console.warn('Körper', e));
    await this.director.load(loader, (p) => onProgress(p * 0.85));
    this.o.player.dynamic.push(...[...this.director.persons.values()].map((p) => ({ x: p.root.position.x, z: p.root.position.z, r: 0.35 })));
    await this.loadExtras(loader);
    await this.traffic.load(this.o.base);
    onProgress(1);
  }

  /** Statisten: gehen auf Wegen, ein paar mit Hund */
  private async loadExtras(loader: PeopleLoader) {
    const walkers = ['x-business', 'x-business2', 'x-walker', 'x-walker2', 'x-walker3', 'x-runner', 'x-doctor', 'x-girl', 'x-boy', 'x-chef', 'x-gardener'];
    const routes = PATHS.filter((p) => p.kind !== 'plaza').map((p) => p.pts);
    let i = 0;
    for (const id of walkers) {
      const model = await loader.load(id).catch(() => null);
      if (!model) continue;
      const p = new Person(id, model);
      const r = routes[i % routes.length]!;
      const pts = r.map(([x, z]) => new THREE.Vector3(x + (i % 2 ? 1.2 : -1.2), 0, z));
      const back = [...pts].reverse();
      p.route = i % 2 ? [...pts, ...back] : [...back, ...pts];
      p.routeI = Math.floor(Math.random() * p.route.length);
      const start = p.route[p.routeI]!;
      p.place(start.x, start.z, 0);
      p.pose = id === 'x-runner' ? 'jog' : 'walk';
      p.walkSpeed = id === 'x-runner' ? 2.8 : 1.05 + Math.random() * 0.3;
      this.o.gfx.scene.add(p.root);
      this.extras.push(p);
      i++;
    }
    // Enten auf dem See, Hunde bei Spaziergängern
    for (const [id, n] of [['x-duck1', 3], ['x-duck2', 3], ['x-goose', 2]] as const) {
      for (let k = 0; k < n; k++) {
        const m = await loader.load(id).catch(() => null);
        if (!m) continue;
        const a = Math.random() * Math.PI * 2, r = 0.3 + Math.random() * 0.55;
        m.position.set(LAKE.x + Math.cos(a) * LAKE.rx * r, -0.95, LAKE.z + Math.sin(a) * LAKE.rz * r);
        m.rotation.y = Math.random() * Math.PI * 2;
        m.userData.swim = { a: Math.random() * 6, s: 0.15 + Math.random() * 0.2, r };
        m.traverse((o) => { (o as THREE.Mesh).castShadow = false; });
        this.o.gfx.scene.add(m);
        this.ducks.push(m);
      }
    }
    for (const [id, owner] of [['x-dog1', 'x-walker'], ['x-dog2', 'x-walker3']] as const) {
      const m = await loader.load(id).catch(() => null);
      const host = this.extras.find((e) => e.id === owner);
      if (!m || !host) continue;
      this.o.gfx.scene.add(m);
      this.dogs.push({ m, host, phase: Math.random() * 6 });
    }
  }
  private ducks: THREE.Object3D[] = [];
  private dogs: { m: THREE.Object3D; host: Person; phase: number }[] = [];

  start() {
    this.running = true;
    this.last = performance.now();
    const loop = (now: number) => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.frame(dt);
    };
    this.raf = requestAnimationFrame(loop);
  }

  private frame(dt: number) {
    const { gfx, player, sky, grass, trees } = this.o;
    this.t += dt;
    player.update(dt);
    const cam = gfx.camera.position;
    const camDir = gfx.camera.getWorldDirection(new THREE.Vector3());
    sky.update(dt, cam);
    grass.update(this.t, cam);
    trees.update(this.t);
    this.body?.update(dt, player);
    // Figuren: nah = volle Animation, fern = gedrosselt, sehr fern = keine
    let k = 0;
    for (const p of [...this.director.persons.values(), ...this.extras]) {
      const d = p.distToPlayer;
      const detail = d < 35 ? 1 : d < 90 ? ((k++ + Math.floor(this.t * 20)) % 3 === 0 ? 1 : 0) : 0;
      p.update(detail ? (d < 35 ? dt : dt * 3) : dt, cam, detail);
      p.root.visible = d < 160;
    }
    for (const d of this.ducks) {
      const s = d.userData.swim as { a: number; s: number; r: number };
      s.a += dt * s.s * 0.12;
      d.position.x = LAKE.x + Math.cos(s.a) * LAKE.rx * s.r; d.position.z = LAKE.z + Math.sin(s.a) * LAKE.rz * s.r;
      d.position.y = -0.93 + Math.sin(this.t * 1.7 + s.a * 10) * 0.012;
      d.rotation.y = -s.a + Math.PI;
    }
    for (const dg of this.dogs) {
      dg.phase += dt;
      const h = dg.host.root;
      const side = new THREE.Vector3(Math.cos(dg.host.facing), 0, -Math.sin(dg.host.facing));
      dg.m.position.copy(h.position).addScaledVector(side, 0.9).add(new THREE.Vector3(Math.sin(dg.host.facing) * 0.6, Math.abs(Math.sin(dg.phase * 7)) * 0.02, Math.cos(dg.host.facing) * 0.6));
      dg.m.rotation.y = dg.host.facing + Math.PI / 2;
    }
    this.director.update(dt, 0, cam, camDir, innerWidth, innerHeight);
    this.director.updateScreens();
    this.o.ov.cross.classList.toggle('on', !!this.director.focus);
    this.stars.update(dt);
    this.traffic.update(dt, cam);
    this.birds.update(dt, cam);
    this.audio.near.copy(cam);
    this.audio.setZones(this.zones(cam), dt);
    gfx.render(dt);
    this.autoQuality(dt);
  }

  private zones(c: THREE.Vector3): Zone {
    const near = (x: number, z: number, r: number) => Math.max(0, 1 - Math.hypot(c.x - x, c.z - z) / r);
    const lake = near(LAKE.x, LAKE.z, LAKE.rx + 40);
    const park = Math.max(0, Math.min(1, (-60 - c.x) / 50));
    const school = Math.max(near(40, 115, 60), near(180, 140, 55) * 0.6);
    let street = 0;
    for (const p of PLAZAS) street = Math.max(street, near(p.x, p.z, p.rx + 30));
    street = Math.max(street, near(-10, -40, 90));
    const city = Math.max(0.15, Math.min(1, (c.x + 80) / 120)) * 0.8;
    return { park: 0.25 + park * 0.75, lake: lake * 1.1, city, school: school * 0.9, street: street * (1 - school) * 0.8 };
  }

  private autoQuality(dt: number) {
    this.fpsAcc += dt; this.fpsN++;
    if (this.fpsAcc < 2) return;
    const fps = this.fpsN / this.fpsAcc;
    this.fpsAcc = 0; this.fpsN = 0;
    if (fps < 40 && this.o.gfx.quality === 'high') { if (++this.lowFrames >= 2) { this.o.gfx.setQuality('medium'); console.info('dream: Qualität → medium', fps.toFixed(0)); } }
    else this.lowFrames = 0;
    (window as unknown as { __dreamFps?: number }).__dreamFps = fps;
  }

  /** Aufwachen: unscharf, Augen zu, weiß, zurück zur Seite */
  async leave() {
    const { ov, lids, player } = this.o;
    player.enabled = false;
    player.unlock();
    if (this.phone.open) this.phone.hide();
    ov.hud.style.opacity = '0'; ov.cross.style.opacity = '0'; ov.click.style.opacity = '0';
    this.audio.fadeOut(3);
    const blur = (px: number) => { ov.canvas.style.filter = `blur(${px.toFixed(1)}px) brightness(${(1 + px / 40).toFixed(2)})`; };
    const b = tween(2200, (t) => blur(t * 18), ease.in);
    await tween(900, (t) => lids.draw(1 - t * 0.55), ease.inOut);
    await tween(400, (t) => lids.draw(0.45 + t * 0.2), ease.out);
    await tween(1100, (t) => lids.draw(0.65 * (1 - t)), ease.in);
    await b;
    ov.white.style.display = 'block';
    await tween(1400, (t) => { ov.white.style.opacity = String(t); }, ease.inOut);
    // hinter dem Weiß aufräumen
    this.running = false;
    cancelAnimationFrame(this.raf);
    removeEventListener('keydown', this.onKey);
    removeEventListener('resize', this.onResize);
    document.removeEventListener('pointerlockchange', this.onLock);
    this.director.dispose();
    this.phone.dispose();
    player.dispose();
    this.audio.dispose();
    this.o.gfx.renderer.dispose();
    this.o.gfx.renderer.forceContextLoss();
    ov.canvas.remove(); lids.draw(1); ov.bubbles.remove(); ov.hud.remove();
    blurPage(1);
    await wait(200);
    await tween(1800, (t) => { blurPage(1 - t); ov.white.style.opacity = String(1 - t); }, ease.inOut);
    blurPage(0);
    ov.destroy();
  }
}
