// Leben in den Läden und Restaurants: Personal mit festen Abläufen (Kasse, Theke, Regale auffüllen, Kaffee, Pizzaofen, Service),
// Kundinnen und Kunden, die durch die Gänge gehen und vor Regalen stehen bleiben, Gäste an den Tischen. Manche schauen dabei
// auf ihr Handy – darauf läuft Stella (feste Bildschirme mit typischen Antworten).
import * as THREE from 'three';
import { Person, fileFor, type PeopleLoader, type Chore } from '../people/people';
import { PhoneScreen } from '../people/screen';
import type { Room } from './interiors';
import type { RoomKind } from './layout';
import { rng } from './arch';

const STAFF: Record<RoomKind, string[]> = {
  grocery: ['h-kofi', 'h-mei'], florist: ['h-lena'], bakery: ['x-chef'], hardware: ['h-tayo'], cafe: ['h-sofia', 'h-kenji'], trattoria: ['x-chef', 'h-hiro'],
};
const GUESTS = ['h-amani', 'h-lukas', 'h-ruth', 'h-lena', 'h-tayo', 'h-sofia', 'h-hiro', 'h-kenji', 'h-mei', 'h-kofi', 'x-business', 'x-business2', 'x-walker2'];
/** wie viele Kunden je Laden stöbern, welcher Anteil der Plätze besetzt ist */
const CROWD: Record<RoomKind, { browse: number; seats: number }> = {
  grocery: { browse: 4, seats: 0 }, florist: { browse: 2, seats: 0 }, bakery: { browse: 1, seats: 0.5 }, hardware: { browse: 3, seats: 0 },
  cafe: { browse: 0, seats: 0.6 }, trattoria: { browse: 0, seats: 0.85 },
};

/** Stella auf den Handys der Gäste: kurze, typische Verläufe (englisch, wie alles in der Welt) */
const CHATS: [string, string, string?][] = [
  ['what’s still on my list?', 'Basil, lemons and oat milk. All three are in aisle two.', 'Shopping · basil · lemons · oat milk'],
  ['book a table for two on Friday', 'Done: Trattoria Sole, Friday at 19:30. I added it to your calendar.', 'Fri 19:30 · Trattoria Sole'],
  ['anything I need to know today?', 'Your next meeting starts in 25 minutes. Enough time for a coffee.', 'Today · 11:00 Design review'],
  ['remind me to call mum tonight', 'I’ll remind you at 19:00.', 'Today 19:00 · Call mum'],
  ['what did Leo want for his birthday?', 'He mentioned a good chef’s knife in his email in March.', 'Leo · birthday 14 Dec'],
];
function chatScreens(): THREE.MeshBasicMaterial[] {
  return CHATS.map(([me, st, card]) => {
    const s = new PhoneScreen();
    s.msgs = [{ from: 'me', text: me, shown: 999 }, { from: 'stella', text: st, shown: 999, card, cardOn: true }];
    s.draw(); s.tex.needsUpdate = true;
    return new THREE.MeshBasicMaterial({ map: s.tex, toneMapped: false });
  });
}

/** others: Szenario-Figuren – im selben Raum kein Gast mit demselben Modell (sonst sieht man Zwillinge) */
export async function populateRooms(rooms: Room[], loader: PeopleLoader, scene: THREE.Scene, others: Person[] = []): Promise<Person[]> {
  const out: Person[] = [];
  const screens = chatScreens();
  const r = rng(2126);
  let g = 0;
  const make = async (id: string, x: number, z: number, face: number) => {
    const model = await loader.load(id).catch(() => null);
    if (!model) return null;
    const p = new Person(id, model);
    p.place(x, z, face);
    p.far = 40;          // hinter Glas: aus der Ferne nicht nötig
    p.walkSpeed = 0.75 + r() * 0.2;
    p.phase = r() * 10;
    // Handy mit Stella vorbereiten (ausgeblendet, bis ein Ablauf es zeigt)
    p.setPhone(true);
    if (p.phone) { p.phone.screen.material = screens[Math.floor(r() * screens.length)]!; }
    p.setPhone(false);
    scene.add(p.root);
    out.push(p);
    used.add(fileFor(id));
    return p;
  };
  let used = new Set<string>(); // je Raum jedes Modell nur einmal
  const chore = (m: { p: THREE.Vector3; face?: number; pose?: Chore['pose']; look?: THREE.Vector3 }, dur: number, extra: Partial<Chore> = {}): Chore =>
    ({ x: m.p.x, z: m.p.z, dur, face: m.face, pose: m.pose, look: m.look, ...extra });

  for (const room of rooms) {
    const crowd = CROWD[room.kind];
    used = new Set();
    const avoid = new Set(others.filter((o) => Math.hypot(o.root.position.x - room.b.x, o.root.position.z - room.b.z) < 16).map((o) => fileFor(o.id)));
    const guest = () => { for (let t = 0; t < GUESTS.length; t++) { const id = GUESTS[g++ % GUESTS.length]!; if (!avoid.has(fileFor(id)) && !used.has(fileFor(id))) return id; } return GUESTS[0]!; };
    // Personal
    for (let i = 0; i < room.staff.length; i++) {
      const steps = room.staff[i]!;
      let id = STAFF[room.kind][i % STAFF[room.kind].length]!;
      if (avoid.has(fileFor(id)) || used.has(fileFor(id))) id = guest();
      const first = steps.find((s) => s.dur > 0) ?? steps[0]!;
      const p = await make(id, first.p.x, first.p.z, first.face ?? 0);
      if (!p) continue;
      p.chores = steps.map((s) => ({ x: s.p.x, z: s.p.z, dur: s.dur, face: s.face, pose: s.pose, look: s.look }));
      p.choreI = steps.indexOf(first);
    }
    // Kundschaft: vom Eingang zu drei, vier Regalen, dort schauen, greifen, manchmal aufs Handy (Einkaufsliste)
    const marks = [...room.browse];
    for (let i = 0; i < crowd.browse && marks.length; i++) {
      const pick: typeof marks = [];
      const n = Math.min(marks.length, 3 + Math.floor(r() * 2));
      const pool = [...marks];
      for (let k = 0; k < n; k++) pick.push(pool.splice(Math.floor(r() * pool.length), 1)[0]!);
      const list: Chore[] = [{ x: room.entry.x, z: room.entry.z, dur: 0 }];
      for (const m of pick) {
        list.push({ x: m.via!.x, z: m.via!.z, dur: 0 });
        list.push(chore(m, 5 + r() * 6, { pose: m.pose ?? (r() < 0.3 ? 'reach' : 'stand'), phone: r() < 0.3 }));
        list.push({ x: m.via!.x, z: m.via!.z, dur: 0 });
      }
      const start = list[2]!;
      const p = await make(guest(), start.x, start.z, start.face ?? 0);
      if (!p) continue;
      p.chores = list; p.choreI = 2;
    }
    // Gäste an den Tischen: sitzen, trinken, schauen zwischendurch auf Stella
    for (const s of room.seats) {
      if (r() > crowd.seats) continue;
      const p = await make(guest(), s.p.x, s.p.z, s.face);
      if (!p) continue;
      p.seatY = -0.45 * p.def.scale;
      p.pose = 'sit';
      const sit = { p: s.p, face: s.face, pose: 'sit' as const };
      // Café/Bäckerei: trinken, reden, aufs Handy schauen; Restaurant: reden und essen
      const drinks = room.kind !== 'trattoria';
      p.chores = [chore(sit, 10 + r() * 8, { chat: true, sip: drinks && r() < 0.5 }), (r() < 0.5 ? chore(sit, 8 + r() * 6, { phone: true }) : chore(sit, 8 + r() * 6, { sip: drinks })), chore(sit, 12 + r() * 10, { chat: true })];
      p.choreI = Math.floor(r() * p.chores.length);
    }
  }
  return out;
}
