// Die laufende Welt: Hauptschleife, Figuren und Szenarien, Statisten, Tiere, Verkehr, Ton-Zonen, Handy, Aufwachen.
import * as THREE from 'three';
import type { Gfx } from '../engine/renderer';
import type { Overlay } from '../ui/overlay';
import { Lids, tween, wait, ease, blurPage } from '../ui/transitions';
import type { Player } from '../engine/player';
import type { SkyRig } from './sky';
import type { Grass } from './grass';
import type { Flowers } from './flowers';
import type { Trees } from './trees';
import { type Streets, STREET_INFO, sidewalk, scooterLoop, scooterKit } from './streets';
import { Audio, type Zone } from '../engine/audio';
import { ShootingStars } from '../fx/star';
import { Director } from '../scenes/director';
import { PeopleLoader, Person, floorHook } from '../people/people';
import { createInteriors, type Interiors } from './interiors';
import { populateRooms } from './shoppers';
import { Phone } from '../ui/phone';
import { installBubbleCss } from '../ui/bubbles';
import { LAKE, PATHS, PLAZAS, SPOTS, BUILDINGS } from './layout';
import { STREET_TREES } from './trees';
import { FOUNTAIN, CHANNELS, BENCHES } from './buildings';
import { Traffic } from './traffic';
import { plazaSeats } from './plazas';
import { ground } from './terrain';
import { Birds } from './birds';
import { createProps } from './props';
import { PlayerBody } from '../engine/body';
import { createLake, JETTY_ANGLE, type Lake } from './lake';
import { WATER_LEVEL } from './layout';

export interface WorldOptions {
  gfx: Gfx; ov: Overlay; lids: Lids; player: Player; sky: SkyRig; grass: Grass; flowers: Flowers; trees: Trees; streets: Streets; base: string; district: 'park' | 'school';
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
  lake: Lake;
  interiors: Interiors;
  private noteUntil = 0;
  private noteTimer = 0;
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
    this.lake = createLake();
    gfx.scene.add(this.lake.group);
    // Steg begehbar: Korridor entlang der Steg-Achse
    const js = new THREE.Vector2(LAKE.x + Math.cos(JETTY_ANGLE) * LAKE.rx * 1.08, LAKE.z + Math.sin(JETTY_ANGLE) * LAKE.rz * 1.08);
    const je = new THREE.Vector2(LAKE.x + Math.cos(JETTY_ANGLE) * LAKE.rx * 0.78, LAKE.z + Math.sin(JETTY_ANGLE) * LAKE.rz * 0.78);
    const jd = je.clone().sub(js); const jl = jd.length(); jd.normalize();
    // begehbare Läden: ebener Boden, Wände/Theken/Regale als Hindernisse, Schiebetüren
    this.interiors = createInteriors();
    gfx.scene.add(this.interiors.group);
    floorHook.fn = (x, z) => this.interiors.floorAt(x, z);
    o.player.obstacles = this.interiors.rooms.map((r) => ({ x: r.b.x, z: r.b.z, r: Math.hypot(r.b.w, r.b.d) / 2 + 2, boxes: r.solids }));
    o.player.walkable = (x, z) => {
      const fl = this.interiors.floorAt(x, z);
      if (fl !== null) return fl;
      const rx = x - js.x, rz = z - js.y;
      const along = rx * jd.x + rz * jd.y, side = Math.abs(rx * -jd.y + rz * jd.x);
      return along > 0.3 && along < jl - 0.2 && side < 0.95 ? WATER_LEVEL + 0.48 : null;
    };
    o.player.onBlocked = (_w, at) => this.blocked(at);
    o.player.dynamic.push({ x: FOUNTAIN.x, z: FOUNTAIN.z, r: FOUNTAIN.r + 0.3 });
    for (const c of CHANNELS) for (let x = c.x0 + 0.8; x <= c.x1 - 0.8; x += 1.4) o.player.dynamic.push({ x, z: c.z, r: c.w / 2 + 0.25 });
    for (const b of BENCHES) for (const dx of [-0.65, 0.65]) o.player.dynamic.push({ x: b.x + dx, z: b.z, r: 0.5 });
    ov.canvas.addEventListener('click', () => { if (!this.phone.open) { o.player.lock(); void this.audio.resume(); } });
    addEventListener('keydown', this.onKey);
    addEventListener('resize', this.onResize);
    document.addEventListener('pointerlockchange', this.onLock);
    // Bühnengröße kann sich auch ohne Fenster-Resize ändern (Rahmen, Hintergrund-Tab): direkt beobachten
    this.ro = new ResizeObserver(() => this.onResize());
    this.ro.observe(ov.canvas);
  }
  private ro: ResizeObserver;

  private onKey = (e: KeyboardEvent) => {
    if (!this.running) return;
    if (e.code === 'KeyP' || e.code === 'Tab') { e.preventDefault(); this.phone.toggle(); }
    if (e.code === 'Escape' && this.phone.open) this.phone.hide();
    if (e.code === 'KeyF') this.toggleFps();
  };
  private onResize = () => { this.o.gfx.resize(); this.o.lids.resize(); };
  private onLock = () => { if (this.o.player.locked) this.o.ov.click.style.opacity = '0'; else if (!this.phone.open && this.running) this.showClickHint(); };

  /** sanft am Wasser abgehalten: Plätschern + kurzer Hinweis (mit Pause, damit er nicht nervt) */
  private blocked(at: THREE.Vector3) {
    const now = performance.now();
    this.audio.splash(new THREE.Vector3(at.x, WATER_LEVEL, at.z));
    if (now < this.noteUntil) return;
    this.noteUntil = now + 10_500;
    const n = this.o.ov.note;
    n.textContent = 'You don’t want to get wet in your dream.';
    n.classList.add('on');
    clearTimeout(this.noteTimer);
    this.noteTimer = window.setTimeout(() => n.classList.remove('on'), 2600);
  }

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
    this.o.player.dynamic.push(...this.traffic.parkedColliders());
    onProgress(1);
  }

  /** Statisten: gehen auf Wegen, ein paar mit Hund */
  private async loadExtras(loader: PeopleLoader) {
    // Statisten: moderne MPFB-Figuren (blender/people_mpfb.py) plus Berufskleidung/Kinder/Hundehalter aus Rocketbox
    // Statisten: moderne MPFB-Figuren (blender/people_mpfb.py) plus Berufskleidung/Kinder/Hundehalter aus Rocketbox
    const walkers = ['h-amani', 'h-lukas', 'h-kenji', 'h-mei', 'h-kofi', 'h-ruth', 'h-lena', 'h-tayo', 'h-sofia', 'h-hiro', 'x-walker', 'x-walker3', 'x-runner', 'x-doctor', 'x-girl', 'x-boy', 'x-chef', 'x-gardener'];
    // Fußwege (ohne Market Street, die hat eigene Spaziergänger unten) und die Gehsteige der Straßen
    const routes: { pts: [number, number][]; street: boolean }[] = [
      ...PATHS.filter((p) => p.kind !== 'street' && p.w < 20).map((p) => ({ pts: p.pts, street: false })),
      ...STREET_INFO.flatMap((info) => [1, -1].map((side) => ({ pts: sidewalk(info, side), street: true }))),
    ];
    let i = 0;
    // belebt wie im Zielbild: jede Figur mehrmals auf verschiedenen Wegen, versetzt (Klone teilen Geometrie und Texturen)
    for (let copy = 0; copy < 2; copy++) for (const id of walkers) {
      if (copy > 0 && !id.startsWith('h-')) continue;
      const model = await loader.load(id).catch(() => null);
      if (!model) continue;
      const p = new Person(id, model);
      const r = routes[(i * 5 + copy) % routes.length]!;
      const off = r.street ? (i % 2 ? 0.45 : -0.45) : (i % 2 ? 1 : -1) * (0.8 + ((i * 7) % 5) * 0.6);
      const pts = r.pts.map(([x, z]) => new THREE.Vector3(x + off, 0, z + off * 0.5));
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
    // E-Scooter auf den Scooter-Spuren der Alleen
    {
      const ids = ['h-tayo', 'h-mei', 'h-lukas', 'h-amani', 'h-kofi'];
      const blvds = STREET_INFO.filter((s) => s.st.kind === 'blvd');
      const mats = { dark: new THREE.MeshStandardMaterial({ color: 0x2b2f35, roughness: 0.5, metalness: 0.4 }), metal: new THREE.MeshStandardMaterial({ color: 0xb9bec6, roughness: 0.3, metalness: 0.9 }), cool: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x8ae9ff, emissiveIntensity: 3.2 }), white: new THREE.MeshStandardMaterial({ color: 0xeeede9, roughness: 0.35 }) };
      for (let k = 0; k < ids.length; k++) {
        const info = blvds[k % blvds.length]!;
        const model = await loader.load(ids[k]!).catch(() => null);
        if (!model) continue;
        const p = new Person(ids[k]!, model);
        const loop = scooterLoop(info).map(([x, z]) => new THREE.Vector3(x, 0, z));
        p.route = loop;
        p.routeI = Math.floor(((k * 0.41 + 0.13) % 1) * loop.length);
        const st = loop[p.routeI]!, nx = loop[(p.routeI + 1) % loop.length]!;
        p.place(st.x, st.z, Math.atan2(nx.x - st.x, nx.z - st.z));
        p.pose = 'ride'; p.walkSpeed = 4.2 + (k % 3) * 0.5; p.seatY = 0.13;
        // Scooter unter die Füße (hängt an der Figur, Maßstab der Figur ausgleichen)
        const kit = { white: [], metal: [], dark: [], wood: [], cool: [], warm: [], orange: [] } as Record<string, THREE.BufferGeometry[]>;
        scooterKit(kit as never, new THREE.Matrix4().makeTranslation(0, -0.13, 0.05));
        const sc = new THREE.Group();
        for (const key of ['white', 'metal', 'dark', 'cool'] as const) for (const g of kit[key]!) { const m = new THREE.Mesh(g, mats[key]); m.castShadow = key !== 'cool'; sc.add(m); }
        sc.scale.setScalar(1 / p.def.scale);
        sc.rotation.y = -p.model.rotation.y * 0;
        p.root.add(sc);
        this.o.gfx.scene.add(p.root);
        this.extras.push(p);
      }
    }
    // belebte Market Street wie im Zielbild: beidseits des Beckens auf und ab
    {
      const ids = ['h-amani', 'h-lukas', 'h-kenji', 'h-mei', 'h-kofi', 'h-ruth', 'h-lena', 'h-tayo', 'h-sofia', 'h-hiro', 'h-mei', 'h-tayo', 'h-lukas', 'h-amani'];
      for (let k = 0; k < ids.length; k++) {
        const model = await loader.load(ids[k]!).catch(() => null);
        if (!model) continue;
        const p = new Person(ids[k]!, model);
        const side = k % 2 ? 1 : -1, z = -40 + side * (2.6 + (k % 3) * 0.9);
        const pts = [new THREE.Vector3(-78, 0, z), new THREE.Vector3(66, 0, z)];
        p.route = side > 0 ? pts : [...pts].reverse();
        p.routeI = k % 2;
        const t = (k * 0.137) % 1;
        p.place(-78 + 144 * t, z, side > 0 ? Math.PI / 2 : -Math.PI / 2);
        p.pose = 'walk'; p.walkSpeed = 0.95 + (k % 4) * 0.12;
        this.o.gfx.scene.add(p.root);
        this.extras.push(p);
      }
    }
    // Leute, die verweilen (wie im Zielbild): sitzen auf den Pflanzringen der Allee, stehen in Grüppchen auf den Plätzen
    const ids = ['h-lukas', 'h-mei', 'h-kofi', 'h-sofia', 'h-amani', 'h-hiro', 'h-lena', 'h-tayo', 'h-ruth', 'h-kenji'];
    let n = 0;
    const freeOf = (x: number, z: number) => Object.values(SPOTS).every((s) => Math.hypot(s.x - x, s.z - z) > 6);
    const add = async (x: number, z: number, face: number, sit: boolean, seat = -0.36) => {
      const id = ids[n++ % ids.length]!;
      const model = await loader.load(id).catch(() => null);
      if (!model) return;
      const p = new Person(id, model);
      p.place(x, z, face);
      if (sit) { p.pose = 'sit'; p.seatY = seat * p.def.scale; }
      p.phase = Math.random() * 10;
      this.o.gfx.scene.add(p.root);
      this.extras.push(p);
      this.o.player.dynamic.push({ x, z, r: 0.35 });
    };
    let k = 0;
    for (const t of STREET_TREES) {
      if (Math.abs(t.z + 40) > 8 || t.x < -80 || t.x > 70 || k++ % 2) continue;
      const a = (k * 2.3) % (Math.PI * 2);
      const x = t.x + Math.sin(a) * 2.15, z = t.z + Math.cos(a) * 2.15;
      if (freeOf(x, z)) await add(x, z, a, true);
    }
    // Leute auf den Bänken der Market Street (jede zweite Bank, ein oder zwei Personen)
    for (let i = 0; i < BENCHES.length; i += 2) {
      const b = BENCHES[i]!;
      const fx = Math.cos(b.face), fz = -Math.sin(b.face); // entlang der Bank
      await add(b.x - fx * 0.5 + Math.sin(b.face) * 0.05, b.z - fz * 0.5 + Math.cos(b.face) * 0.05, b.face, true, -0.45);
      if (i % 4 === 0) await add(b.x + fx * 0.6 + Math.sin(b.face) * 0.05, b.z + fz * 0.6 + Math.cos(b.face) * 0.05, b.face, true, -0.45);
    }
    // Gäste an den Café-Tischen (gleiche Lage wie in buildings.ts)
    for (const b of BUILDINGS.filter((bb) => bb.kind === 'cafe')) {
      for (let t = 0; t < 3; t++) {
        const lx = -b.w / 2 + 2.5 + t * ((b.w - 5) / 2), lz = b.d / 2 + 5.5;
        for (const sx of t === 1 ? [-0.85] : [-0.85, 0.85]) {
          const cx = lx + sx, x = b.x + Math.cos(b.rot) * cx + Math.sin(b.rot) * lz, z = b.z - Math.sin(b.rot) * cx + Math.cos(b.rot) * lz;
          if (!freeOf(x, z)) continue;
          await add(x, z, b.rot + (sx < 0 ? Math.PI / 2 : -Math.PI / 2), true);
        }
      }
    }
    // Gäste auf den Plätzen: an Café-Tischen und am Rand der Baum-Inseln (jeder zweite Platz)
    { let q = 0; for (const st of plazaSeats()) if (q++ % 2 === 0 && freeOf(st.x, st.z)) await add(st.x, st.z, st.face, true, -0.44); }
    for (const pl of PLAZAS) {
      for (let g = 0; g < 3; g++) {
        const a = g * 2.1 + pl.x * 0.01, r = 0.45 + (g % 2) * 0.3;
        const x = pl.x + Math.cos(a) * pl.rx * r, z = pl.z + Math.sin(a) * pl.rz * r;
        if (!freeOf(x, z)) continue;
        const f = a * 1.7;
        await add(x + Math.sin(f) * 0.6, z + Math.cos(f) * 0.6, f + Math.PI, false);
        await add(x - Math.sin(f) * 0.6, z - Math.cos(f) * 0.6, f, false);
      }
    }
    // Personal, Kundschaft und Gäste in den Läden und Restaurants
    this.extras.push(...await populateRooms(this.interiors.rooms, loader, this.o.gfx.scene, [...this.director.persons.values()]));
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
    this.softwareWarning();
    if (/[?&]fps\b/.test(location.search)) this.toggleFps();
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

  prof: Record<string, number> = {};
  private mark(k: string, t0: number) { const v = performance.now() - t0; this.prof[k] = (this.prof[k] ?? v) * 0.9 + v * 0.1; return performance.now(); }

  private frameNo = 0;
  private frame(dt: number) {
    this.frameNo++;
    const { gfx, player, sky, grass, trees } = this.o;
    let t0 = performance.now();
    this.t += dt;
    player.update(dt);
    const cam = gfx.camera.position;
    const camDir = gfx.camera.getWorldDirection(new THREE.Vector3());
    sky.update(dt, cam);
    grass.update(this.t, cam);
    this.o.flowers.update(this.t, cam);
    trees.update(this.t, cam);
    this.body?.update(dt, player);
    t0 = this.mark('pre', t0);
    // Figuren: nah = volle Animation, fern = gedrosselt, sehr fern = keine
    let k = 0;
    for (const p of [...this.director.persons.values(), ...this.extras]) {
      const d = p.distToPlayer;
      // nah jedes Bild, mittel jedes 2., fern jedes 4. Bild animieren (Logik ist der Engpass, nicht die Grafikkarte)
      const every = d < 18 ? 1 : d < 45 ? 2 : 4;
      const detail = d < Math.min(90, p.far) && (k++ + this.frameNo) % every === 0 ? 1 : 0; // unsichtbare nicht animieren
      p.update(dt, cam, detail ? every : 0); // Bewegung immer mit echter Zeit, Animation mit zusammengefasster
      // weit weg unsichtbar (in der dichten Stadt ohnehin verdeckt), Schatten nur nah: Figuren sind der teuerste Teil des Bildes
      p.root.visible = d < p.far;
      const shadow = d < 30 && p.far > 50; // in Läden: ohnehin im Schatten des Gebäudes
      if (p.root.userData.shadow !== shadow) { p.root.userData.shadow = shadow; p.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = shadow && !o.userData.face; }); }
      const face = d < 20; // Augen, Brauen, Wimpern sieht man aus der Ferne nicht
      if (p.root.userData.faceOn !== face) { p.root.userData.faceOn = face; p.root.traverse((o) => { if (o.userData.face) o.visible = face; }); }
    }
    t0 = this.mark('people', t0);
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
      dg.m.position.y = ground(dg.m.position.x, dg.m.position.z) + Math.abs(Math.sin(dg.phase * 7)) * 0.02; // eigener Boden, nicht der des Halters
      dg.m.rotation.y = dg.host.facing + Math.PI / 2;
    }
    this.director.update(dt, 0, cam, camDir, this.o.ov.canvas.clientWidth || innerWidth, this.o.ov.canvas.clientHeight || innerHeight);
    this.director.updateScreens();
    this.o.ov.cross.classList.toggle('on', !!this.director.focus);
    this.stars.update(dt);
    this.lake.update(this.t);
    this.interiors.update(cam, dt);
    this.traffic.update(dt, cam);
    this.traffic.collide(this.o.player);
    this.o.streets.update(dt, cam);
    this.birds.update(dt, cam);
    this.audio.near.copy(cam);
    this.audio.setZones(this.zones(cam), dt);
    t0 = this.mark('logic', t0);
    gfx.renderer.info.autoReset = false; gfx.renderer.info.reset();
    gfx.render(dt);
    t0 = this.mark('render', t0);
    (window as unknown as { __dreamProf?: unknown }).__dreamProf = this.prof;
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

  private fpsEl: HTMLDivElement | null = null;
  private autoQuality(dt: number) {
    this.fpsAcc += dt; this.fpsN++;
    if (this.fpsAcc < 1.5) return;
    const fps = this.fpsN / this.fpsAcc;
    this.fpsAcc = 0; this.fpsN = 0;
    (window as unknown as { __dreamFps?: number }).__dreamFps = fps;
    const g = this.o.gfx;
    if (this.fpsEl) this.fpsEl.textContent = `${fps.toFixed(0)} fps · ${g.quality} · ${g.gpu.name.slice(0, 60)}`;
    if (this.t < 6) return; // Anlaufphase (Shader, Texturen) nicht werten
    if (fps < 42) {
      if (++this.lowFrames >= 2) {
        this.lowFrames = 0;
        const next = g.quality === 'high' ? 'medium' : g.quality === 'medium' ? 'low' : null;
        if (next) { g.setQuality(next); console.info(`dream: Qualität → ${next} (${fps.toFixed(0)} fps)`); }
      }
    } else this.lowFrames = 0;
  }

  toggleFps() {
    if (this.fpsEl) { this.fpsEl.remove(); this.fpsEl = null; return; }
    this.fpsEl = document.createElement('div');
    this.fpsEl.style.cssText = 'position:absolute;right:12px;top:12px;font:500 12px "Geist Mono",monospace;color:#fff;background:rgba(0,0,0,.45);padding:6px 10px;border-radius:8px;pointer-events:none';
    this.o.ov.root.appendChild(this.fpsEl);
  }

  /** Browser zeichnet ohne Grafikkarte → klarer Hinweis statt stummer Ruckelei */
  softwareWarning() {
    if (!this.o.gfx.gpu.software) return;
    this.o.gfx.setQuality('low');
    const el = document.createElement('div');
    el.style.cssText = 'position:absolute;left:50%;top:18px;transform:translateX(-50%);max-width:560px;font:400 14px/1.45 Geist,system-ui,sans-serif;color:#111;background:rgba(255,255,255,.95);padding:14px 18px;border-radius:16px;box-shadow:0 10px 40px rgba(0,0,0,.25);z-index:5';
    el.innerHTML = '<b>Your browser is drawing without your graphics card</b>, so the dream will stutter. Turn on hardware acceleration (Chrome/Edge: Settings → System → “Use graphics acceleration when available”), restart the browser and step in again.';
    this.o.ov.root.appendChild(el);
    setTimeout(() => el.remove(), 20000);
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
    this.ro.disconnect();
    document.removeEventListener('pointerlockchange', this.onLock);
    this.director.dispose();
    this.phone.dispose();
    player.dispose();
    this.audio.dispose();
    this.o.gfx.renderer.dispose();
    this.o.gfx.renderer.forceContextLoss();
    ov.canvas.remove(); lids.draw(1); ov.bubbles.remove(); ov.hud.remove();
    ov.framed(false); // hinter dem Weiß: Rahmen weg, damit beim Aufblenden die Website erscheint
    blurPage(1);
    await wait(200);
    await tween(1800, (t) => { blurPage(1 - t); ov.white.style.opacity = String(1 - t); }, ease.inOut);
    blurPage(0);
    ov.destroy();
  }
}
