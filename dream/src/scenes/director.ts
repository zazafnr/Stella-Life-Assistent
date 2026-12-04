// Regie: stellt die Figuren der Szenarien auf, startet ein Szenario, wenn man hinschaut, und spielt es ab
// (Stimme, Wort-für-Wort-Blasen, Handy-Bildschirm, Sternschnuppe, Geräusche). Ohne Tonspur läuft es stumm mit geschätztem Tempo.
import * as THREE from 'three';
import { SCENARIOS, type Scenario, type Line } from '../../scenarios/scenarios';
import { castById } from '../../scenarios/cast';
import { SPOTS } from '../world/layout';
import { Person, PeopleLoader } from '../people/people';
import { PhoneScreen } from '../people/screen';
import { Bubble, type WordTime } from '../ui/bubbles';
import type { Audio } from '../engine/audio';
import type { ShootingStars } from '../fx/star';

interface VoiceLine { f: string; w: [number, number][]; d: number; }
type Manifest = Record<string, VoiceLine>;

/** Gruppe = alle Szenarien am selben Ort mit derselben Besetzung, als Folge */
interface Group { spot: string; scenarios: Scenario[]; people: Map<string, Person>; next: number; state: 'idle' | 'playing' | 'rest'; rest: number; anchor: THREE.Vector3; }

export class Director {
  groups: Group[] = [];
  persons = new Map<string, Person>();
  screens = new Map<string, PhoneScreen>();
  private manifest: Manifest = {};
  private bubbles: Bubble[] = [];
  private current: { g: Group; cancel: boolean } | null = null;
  played = new Set<string>();
  focus: Person | null = null;

  /** Bildschirm-Vergrößerung neben der Person, wenn man nah dran ist (sonst ist das Handy zu klein zum Lesen) */
  private peek: HTMLDivElement;
  private peekOf: string | null = null;

  constructor(private scene: THREE.Scene, private camera: THREE.PerspectiveCamera, private layer: HTMLElement, private audio: Audio, private stars: ShootingStars, private base: string) {
    if (!document.getElementById('dream-peek-style')) {
      const st = document.createElement('style'); st.id = 'dream-peek-style';
      st.textContent = `#dream-root .d-peek{position:absolute;left:0;top:0;width:200px;height:425px;border-radius:30px;padding:7px;background:#c3c6cc;box-shadow:0 18px 50px rgba(0,0,0,.35),inset 0 0 0 1.5px rgba(255,255,255,.6);opacity:0;transition:opacity .35s;pointer-events:none;will-change:transform}
#dream-root .d-peek canvas{width:100%;height:100%;border-radius:24px;display:block;background:#fff}
#dream-root .d-peek::before{content:'';position:absolute;top:11px;left:50%;width:40px;height:10px;margin-left:-20px;border-radius:6px;background:#111;z-index:2}`;
      document.head.appendChild(st);
    }
    this.peek = document.createElement('div'); this.peek.className = 'd-peek';
    layer.appendChild(this.peek);
    if (!document.getElementById('dream-mark-style')) {
      const st = document.createElement('style'); st.id = 'dream-mark-style';
      st.textContent = `#dream-root .d-mark{position:absolute;left:0;top:0;width:18px;height:14px;margin:-14px 0 0 -9px;pointer-events:none;opacity:0;transition:opacity .4s;will-change:transform,opacity}
#dream-root .d-mark i{position:absolute;inset:0;background:#fff;clip-path:polygon(0 0,100% 0,50% 100%);border-radius:2px;filter:drop-shadow(0 1px 3px rgba(0,0,0,.45));animation:d-mark-bob 2.4s ease-in-out infinite}
#dream-root .d-mark.on i{animation:d-mark-bob 2.4s ease-in-out infinite,d-mark-pulse 1.2s ease-in-out infinite}
@keyframes d-mark-bob{50%{transform:translateY(-4px)}}
@keyframes d-mark-pulse{50%{filter:drop-shadow(0 0 6px rgba(255,255,255,.95)) drop-shadow(0 1px 3px rgba(0,0,0,.4))}}`;
      document.head.appendChild(st);
    }
  }

  /** Markierung (umgedrehtes weißes Dreieck) über Figuren, mit denen gerade etwas passieren kann */
  private marks = new Map<Group, HTMLDivElement>();
  private updateMarks(cam: THREE.Vector3, w: number, h: number, focusGroup: Group | null) {
    const v = new THREE.Vector3();
    for (const g of this.groups) {
      const lead = g.people.values().next().value as Person | undefined;
      let el = this.marks.get(g);
      const show = !!lead && lead.root.visible && g.state === 'idle' && !this.current && lead.distToPlayer < 32;
      if (!show) { if (el) el.style.opacity = '0'; continue; }
      if (!el) { el = document.createElement('div'); el.className = 'd-mark'; el.innerHTML = '<i></i>'; this.layer.appendChild(el); this.marks.set(g, el); }
      lead!.head.getWorldPosition(v); v.y += 0.18;
      v.project(this.camera);
      if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) { el.style.opacity = '0'; continue; }
      const d = lead!.distToPlayer;
      const scale = Math.max(0.6, Math.min(1.3, 6 / Math.max(3, d)));
      el.style.transform = `translate(${((v.x * 0.5 + 0.5) * w).toFixed(1)}px,${((-v.y * 0.5 + 0.5) * h).toFixed(1)}px) scale(${scale.toFixed(2)})`;
      el.style.opacity = String(Math.max(0, Math.min(0.95, (32 - d) / 14)));
      el.classList.toggle('on', g === focusGroup);
    }
    void cam;
  }

  private updatePeek(cam: THREE.Vector3, w: number, h: number) {
    let best: Person | null = null;
    for (const p of this.persons.values()) {
      if (!p.phone || !p.phone.mesh.visible || p.distToPlayer > 6.5 || !this.screens.has(p.id)) continue;
      if (!best || p.distToPlayer < best.distToPlayer) best = p;
    }
    if (!best) { this.peek.style.opacity = '0'; return; }
    const wp = best.phone!.mesh.getWorldPosition(new THREE.Vector3());
    const v = wp.clone().project(this.camera);
    if (v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) { this.peek.style.opacity = '0'; return; }
    if (this.peekOf !== best.id) {
      this.peekOf = best.id;
      this.peek.querySelector('canvas')?.remove();
      this.peek.appendChild(this.screens.get(best.id)!.canvas);
    }
    const sx = (v.x * 0.5 + 0.5) * w, sy = (-v.y * 0.5 + 0.5) * h;
    const scale = Math.max(0.8, Math.min(1.1, 3.2 / Math.max(1, best.distToPlayer)));
    // seitlich neben den Körper (Pixel je Meter in dieser Entfernung), auf der Seite mit mehr Platz
    const pxm = h / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * Math.max(0.5, wp.distanceTo(this.camera.position)));
    const off = 0.42 * pxm + 24;
    const right = sx < w * 0.62;
    const x = right ? Math.min(w - 210 * scale, sx + off) : Math.max(10, sx - off - 200 * scale);
    const y = Math.max(10, Math.min(h - 440 * scale, sy - 210 * scale));
    this.peek.style.transform = `translate(${x.toFixed(0)}px,${y.toFixed(0)}px) scale(${scale.toFixed(3)})`;
    this.peek.style.transformOrigin = '0 0';
    this.peek.style.opacity = String(Math.max(0, Math.min(1, (6.5 - best.distToPlayer) / 1.5)));
    void cam;
  }

  async load(loader: PeopleLoader, onProgress: (p: number) => void, only?: Set<string>) {
    try { const r = await fetch(`${this.base}/voices/manifest.json`); if (r.ok) this.manifest = await r.json(); } catch { /* stumm */ }
    // Gruppen bilden
    const bySpot = new Map<string, Scenario[]>();
    for (const s of SCENARIOS) { if (!bySpot.has(s.spot)) bySpot.set(s.spot, []); bySpot.get(s.spot)!.push(s); }
    for (const [spot, list] of bySpot) {
      // Reihenfolge: Voraussetzungen zuerst
      list.sort((a, b) => (a.after === b.id ? 1 : b.after === a.id ? -1 : a.n - b.n));
      const ordered: Scenario[] = [];
      const pending = [...list];
      while (pending.length) {
        const i = pending.findIndex((s) => !s.after || ordered.some((o) => o.id === s.after) || !list.some((o) => o.id === s.after));
        ordered.push(pending.splice(i < 0 ? 0 : i, 1)[0]!);
      }
      const sp = SPOTS[spot];
      if (!sp) { console.warn('Ort fehlt', spot); continue; }
      this.groups.push({ spot, scenarios: ordered, people: new Map(), next: 0, state: 'idle', rest: 0, anchor: new THREE.Vector3(sp.x, 0, sp.z) });
    }
    // Figuren laden (je Gruppe die Vereinigung der Besetzung)
    const jobs: Promise<void>[] = [];
    let done = 0;
    const total = this.groups.reduce((n, g) => n + new Set(g.scenarios.flatMap((s) => s.cast)).size, 0);
    for (const g of this.groups) {
      const cast = [...new Set(g.scenarios.flatMap((s) => s.cast))];
      if (only && !only.has(g.scenarios[0]!.district)) continue;
      const sp = SPOTS[g.spot]!;
      const pose = g.scenarios[0]!.pose ?? 'stand';
      cast.forEach((id, i) => {
        jobs.push(loader.load(id).then((model) => {
          const p = new Person(id, model);
          const [ox, oz, face] = arrange(i, cast.length, sp.face);
          p.place(sp.x + ox, sp.z + oz, face);
          if (pose === 'sit') { p.pose = 'sit'; p.seatY = -0.44 * p.def.scale; }
          else if (pose === 'lean') p.pose = 'lean';
          else if (pose === 'walk' || pose === 'jog') {
            p.pose = pose;
            p.walkSpeed = pose === 'jog' ? 2.6 : 1.15;
            const r = pose === 'jog' ? 0 : 7;
            p.route = pose === 'jog' ? lakeLoop() : [new THREE.Vector3(sp.x - Math.cos(sp.face) * r, 0, sp.z + Math.sin(sp.face) * r), new THREE.Vector3(sp.x + Math.cos(sp.face) * r, 0, sp.z - Math.sin(sp.face) * r)];
          }
          if (id === 'amara') { p.pose = 'wheel'; p.seatY = -0.36; }
          p.setPhone(false);
          g.people.set(id, p);
          this.persons.set(`${g.spot}:${id}`, p);
          this.scene.add(p.root);
          onProgress(++done / total);
        }).catch((e) => { console.warn('Figur', id, e); onProgress(++done / total); }));
      });
    }
    await Promise.all(jobs);
    // Gesprächspartner schauen sich an
    for (const g of this.groups) {
      const ps = [...g.people.values()];
      if (ps.length > 1) ps.forEach((p, i) => { const o = ps[(i + 1) % ps.length]!; p.rig.look = o.head.getWorldPosition(new THREE.Vector3()); });
    }
  }

  /** jedes Frame: Auslöser prüfen, Blasen bewegen */
  update(dt: number, now: number, cam: THREE.Vector3, camDir: THREE.Vector3, w: number, h: number) {
    for (const b of this.bubbles) b.update(now, this.camera, w, h);
    this.updatePeek(cam, w, h);
    // auf wen schaut der Spieler?
    let best: { g: Group; p: Person; score: number } | null = null;
    for (const g of this.groups) {
      if (g.state === 'rest') { g.rest -= dt; if (g.rest <= 0) g.state = 'idle'; }
      for (const p of g.people.values()) {
        const chest = p.root.position.clone().add(new THREE.Vector3(0, 1.25 * p.def.scale + p.seatY * 0.6, 0));
        const to = chest.sub(cam);
        const d = to.length();
        if (d > 9) continue;
        const ang = to.normalize().angleTo(camDir);
        const tol = Math.atan(0.75 / d) + 0.06;
        if (ang < tol || d < 2.2) { const score = d + ang * 10; if (!best || score < best.score) best = { g, p, score }; }
      }
    }
    this.focus = best?.p ?? null;
    this.updateMarks(cam, w, h, best?.g ?? null);
    if (best && best.g.state === 'idle' && !this.current) void this.play(best.g);
    // Szenario abbrechen, wenn man weggeht
    if (this.current && this.current.g.anchor.distanceTo(new THREE.Vector3(cam.x, 0, cam.z)) > 30) this.current.cancel = true;
    // Blick der Figuren zum Spieler, wenn er nah ist und sie nichts tun
    for (const g of this.groups) for (const p of g.people.values()) {
      if (g.people.size === 1 && p.distToPlayer < 4 && g.state !== 'playing') p.rig.look = cam.clone();
    }
  }

  private key(s: Scenario, i: number) { return `${s.id}.${i}`; }

  private async play(g: Group) {
    const s = g.scenarios[g.next]!;
    const run = { g, cancel: false };
    this.current = run;
    g.state = 'playing';
    const sp = SPOTS[g.spot]!;
    const anchorHead = new THREE.Vector3(sp.x, 1.6, sp.z);
    for (const p of g.people.values()) p.busy = true;
    // passender Bildschirm je Person
    const screenOf = (id: string) => {
      let sc = this.screens.get(id);
      if (!sc) { sc = new PhoneScreen(); this.screens.set(id, sc); sc.owner = castById.get(id)?.name ?? ''; }
      const p = g.people.get(id);
      if (p) { p.setPhone(true); if (p.phone) (p.phone.screen.material as THREE.MeshBasicMaterial).map = sc.tex, ((p.phone.screen.material as THREE.MeshBasicMaterial).color.set(0xffffff)), ((p.phone.screen.material as THREE.MeshBasicMaterial).needsUpdate = true); }
      return sc;
    };
    const telegram = s.lines.some((l) => 'act' in l && l.act === 'telegram');
    const drag = s.lines.some((l) => 'act' in l && l.act === 'drag');
    const phoneOwners = new Set(s.lines.flatMap((l) => ('type' in l ? [l.who] : 'stella' in l ? [l.to] : [])));
    for (const id of phoneOwners) { screenOf(id).reset(telegram ? 'telegram' : drag ? 'calendar' : 'stella'); }
    await sleep(500);
    try {
      for (let i = 0; i < s.lines.length && !run.cancel; i++) {
        const l = s.lines[i]!;
        await this.line(s, i, l, g, screenOf, run, anchorHead);
        await sleep(350);
      }
      if (!run.cancel) { this.played.add(s.id); await sleep(1400); }
    } finally {
      for (const b of this.bubbles) b.close();
      this.bubbles = [];
      for (const id of phoneOwners) { const p = g.people.get(id); p?.setPhone(false); }
      for (const p of g.people.values()) { p.busy = false; p.rig.talk = 0; }
      this.audio.duck(false);
      if (!run.cancel) { g.next = (g.next + 1) % g.scenarios.length; g.state = 'rest'; g.rest = g.next === 0 ? 45 : 2.5; }
      else g.state = 'idle';
      this.current = null;
    }
  }

  private async line(s: Scenario, i: number, l: Line, g: Group, screenOf: (id: string) => PhoneScreen, run: { cancel: boolean }, _anchor: THREE.Vector3) {
    const vl = this.manifest[this.key(s, i)];
    const who = 'who' in l ? l.who : 'to' in l ? l.to : '';
    const p = g.people.get(who);
    if ('act' in l) {
      const at = p?.head.getWorldPosition(new THREE.Vector3()) ?? new THREE.Vector3();
      switch (l.act) {
        case 'phone-out': screenOf(l.who); await sleep(900); break;
        case 'phone-away': p?.setPhone(false); break;
        case 'push': { const sc = screenOf(l.who); const next = s.lines.slice(i).find((x) => 'stella' in x) as { stella: string } | undefined; if (next) sc.push(next.stella); this.audio.chime(at); await sleep(1300); break; }
        case 'voice-note': { const sc = screenOf(l.who); sc.voiceNext = true; sc.recording = true; sc.dirty = true; await sleep(500); break; }
        case 'photo': screenOf(l.who); this.audio.tap(at); await sleep(300); this.audio.tap(at); await sleep(900); break;
        case 'drag': screenOf(l.who).reset('calendar'); await sleep(2600); break;
        case 'telegram': screenOf(l.who).reset('telegram'); await sleep(700); break;
        case 'sip': this.audio.sip(at); await sleep(1100); break;
        case 'laugh': await sleep(900); break;
        case 'point': await sleep(700); break;
        case 'hydraulics': this.audio.hydraulics(at, 3.2); await sleep(1800); break;
        case 'bell': await sleep(1500); break;
      }
      return;
    }
    if ('type' in l) {
      const sc = screenOf(l.who);
      sc.startTyping(l.type);
      const at = p?.head.getWorldPosition(new THREE.Vector3()) ?? new THREE.Vector3();
      if (p) p.rig.look = null;
      while (sc.typing && !run.cancel) { if (sc.typeStep() && Math.random() < 0.8) this.audio.tap(at); await sleep(55 + Math.random() * 70); }
      await sleep(250);
      return;
    }
    const kind = 'stella' in l ? 'stella' : 'think' in l ? 'think' : 'say';
    const text = 'stella' in l ? l.stella : 'think' in l ? l.think : l.say;
    // gesprochene Sprachnachricht erscheint im Chat
    { const sc = this.screens.get(who); if (kind === 'say' && sc?.voiceNext) sc.voice(text.replace(/^Stella,\s*/i, '')); }
    const anchor = p?.head ?? new THREE.Object3D();
    const buf = vl ? await this.audio.load(`${this.base}/voices/${vl.f}`) : null;
    const words = text.split(/\s+/);
    const times: WordTime[] | null = vl && vl.w.length === words.length ? vl.w.map(([a, b], k) => ({ w: words[k]!, s: a, e: b })) : null;
    const name = castById.get(who)?.name ?? '';
    const bubble = new Bubble(this.layer, anchor, kind, name, text, times, 'stella' in l ? l.card : undefined);
    this.bubbles.push(bubble);
    // ältere Blasen derselben Person schließen
    for (const b of this.bubbles) if (b !== bubble && b.anchor === anchor) b.close();
    this.bubbles = this.bubbles.filter((b) => b === bubble || b.anchor !== anchor);
    let msg: ReturnType<PhoneScreen['stella']> | null = null;
    if (kind === 'stella') {
      const sc = screenOf(who);
      if (sc.banner) sc.banner = null;
      msg = sc.stella(text, (l as { card?: string }).card);
      const head = anchor.getWorldPosition(new THREE.Vector3());
      this.stars.spawn(head, this.camera);
      this.audio.sparkle(head);
    }
    this.audio.duck(true);
    const clock = () => this.audio.ctx.currentTime;
    if (buf) {
      bubble.start(clock() + 0.05, clock);
      if (p && kind !== 'think') p.rig.gesture = Math.random();
      const talking = p && kind === 'say';
      const t0 = clock();
      const anim = setInterval(() => {
        const t = clock() - t0;
        if (talking) p!.rig.talk = times ? (times.some((wt) => t >= wt.s && t <= wt.e) ? 0.7 + Math.random() * 0.3 : 0.05) : 0.6;
        if (msg) { msg.shown = times ? times.filter((wt) => t >= wt.s).length : Math.ceil((t / buf.duration) * words.length); screenOf(who).dirty = true; }
      }, 50);
      await this.audio.play(buf, kind === 'think' ? null : kind === 'stella' ? (p?.phone?.mesh ?? anchor) : p?.mouth ?? anchor, kind === 'think' ? 'thought' : kind === 'stella' ? 'stella' : 'voice');
      clearInterval(anim);
    } else {
      bubble.start(performance.now() / 1000, () => performance.now() / 1000);
      const t0 = performance.now() / 1000;
      const dur = bubble.duration;
      while (!run.cancel && performance.now() / 1000 - t0 < dur) {
        const t = performance.now() / 1000 - t0;
        if (p && kind === 'say') p.rig.talk = 0.5 + Math.sin(t * 18) * 0.3;
        if (msg) { msg.shown = Math.ceil((t / dur) * words.length); screenOf(who).dirty = true; }
        await sleep(50);
      }
    }
    if (p) p.rig.talk = 0;
    if (msg) { msg.shown = words.length; msg.cardOn = true; screenOf(who).dirty = true; }
    this.audio.duck(false);
    await sleep(kind === 'think' ? 900 : 700);
  }

  /** Bubble-Zeitbasis: mit Ton → AudioContext-Zeit, sonst performance.now */
  now(): number { return this.audio.ctx.currentTime; }

  updateScreens() { for (const s of this.screens.values()) s.draw(); }

  dispose() { for (const b of this.bubbles) b.close(); this.peek.remove(); for (const m of this.marks.values()) m.remove(); }
}

function arrange(i: number, n: number, face: number): [number, number, number] {
  if (n === 1) return [0, 0, face];
  if (n === 2) {
    const side = i === 0 ? -1 : 1;
    const rx = Math.cos(face) * 0.62 * side, rz = -Math.sin(face) * 0.62 * side;
    return [rx, rz, face - side * 1.1];
  }
  const a = face + Math.PI + (i / n) * Math.PI * 2 + Math.PI / n;
  const r = 0.95;
  const x = Math.sin(a) * r, z = Math.cos(a) * r;
  return [x, z, Math.atan2(-x, -z)];
}

function lakeLoop(): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; pts.push(new THREE.Vector3(-175 + Math.cos(a) * 64, 0, 70 + Math.sin(a) * 46)); }
  return pts;
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
