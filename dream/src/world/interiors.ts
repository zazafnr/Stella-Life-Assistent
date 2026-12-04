// Begehbare Läden und Restaurants (Market Street + Bean Lab am Campus): echte Innenräume statt Interior Mapping.
// Je Laden: Glasfront mit Schiebetür, Boden, Decke mit Licht, Einrichtung nach Art (Supermarkt, Blumen, Bäckerei, Baumarkt,
// Café, Trattoria), Kollision, Laufwege und Plätze für Personal und Gäste. Alles je Material zusammengeführt (wenige Draw-Calls).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BUILDINGS, SPOTS, SEAT_SPOTS, type Building, type RoomKind } from './layout';
import { ground } from './terrain';
import { box, slab, rng, seedOf, tint } from './arch';
import type { Pose } from '../people/rig';
import { SCENARIOS } from '../../scenarios/scenarios';
/** Orte, an denen tatsächlich ein Szenario spielt (nur dort weicht Personal/Kundschaft aus) */
const USED_SPOTS = new Set(SCENARIOS.map((sc) => sc.spot));

type IP = 'paint' | 'gloss' | 'metal' | 'dark' | 'clear' | 'warm' | 'cool' | 'fire' | 'pack';
const Y = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);

/** Hindernis (gedrehtes Rechteck, Welt) – Player prüft es wie Gebäude */
export interface Solid { x: number; z: number; rot: number; w: number; d: number; }
/** Platz für Figuren (Welt): wo, Blickrichtung, wohin sie schauen, über welchen freien Punkt man hinkommt */
export interface Mark { p: THREE.Vector3; face: number; look?: THREE.Vector3; via?: THREE.Vector3; pose?: Pose; }
export interface StaffStep { p: THREE.Vector3; dur: number; face?: number; pose?: Pose; look?: THREE.Vector3; }
export interface Room {
  id: string; kind: RoomKind; b: Building;
  W: number; D: number; R: number; H: number; y: number;
  solids: Solid[];
  /** Kunden stöbern hier */ browse: Mark[];
  /** Gäste sitzen hier */ seats: Mark[];
  /** Abläufe des Personals (je Person eine Liste) */ staff: StaffStep[][];
  /** Eingang innen (Welt) */ entry: THREE.Vector3;
  doors: { l: THREE.Object3D; r: THREE.Object3D; at: THREE.Vector3; open: number }[];
  light: THREE.Vector3;
}

// ───────────────────────── Bild-Atlas ─────────────────────────
// Ein Bild (8×8 Felder) für Verpackungen, Etiketten, Bilder und Plakate: viele verschiedene Motive, ein Draw-Call.
const ATLAS_N = 8, CELL = 128;
export const CELLS = { pack: [0, 40] as const, label: [40, 48] as const, art: [48, 56] as const, poster: [56, 64] as const };
const POSTERS = ['Fresh today', 'Local apples', 'Grown in Haven', 'Oat milk −20 %', 'Repair, don’t replace', 'Seasonal tulips', 'Bread from 7:00', 'Zero waste refills'];
function atlas(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = ATLAS_N * CELL;
  const g = c.getContext('2d')!;
  const r = rng(777);
  const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');
  const PAL = [0xe63946, 0xf1faee, 0xa8dadc, 0x457b9d, 0xffb703, 0xfb8500, 0x2a9d8f, 0xe9c46a, 0xf4a261, 0x264653, 0x8ecae6, 0xd62828, 0xfefae0, 0x6a994e, 0xbc4749, 0xcdb4db, 0x3d405b, 0x81b29a];
  const col = () => hex(PAL[Math.floor(r() * PAL.length)]!);
  for (let i = 0; i < ATLAS_N * ATLAS_N; i++) {
    const x0 = (i % ATLAS_N) * CELL, y0 = Math.floor(i / ATLAS_N) * CELL;
    g.save(); g.beginPath(); g.rect(x0, y0, CELL, CELL); g.clip(); g.translate(x0, y0);
    if (i < 40) {
      // Verpackung: Grundfarbe, Band, Logo, „Schrift“-Striche
      const bg = col(); g.fillStyle = bg; g.fillRect(0, 0, CELL, CELL);
      const v = i % 4;
      g.fillStyle = col();
      if (v === 0) g.fillRect(0, CELL * 0.55, CELL, CELL * 0.22);
      else if (v === 1) { g.beginPath(); g.arc(CELL / 2, CELL * 0.45, CELL * 0.22, 0, 7); g.fill(); }
      else if (v === 2) for (let k = -4; k < 8; k++) { g.beginPath(); g.moveTo(k * 24, CELL); g.lineTo(k * 24 + 12, CELL); g.lineTo(k * 24 + 12 + CELL, 0); g.lineTo(k * 24 + CELL, 0); g.fill(); }
      else { const gr = g.createLinearGradient(0, 0, 0, CELL); gr.addColorStop(0, bg); gr.addColorStop(1, g.fillStyle as string); g.fillStyle = gr; g.fillRect(0, 0, CELL, CELL); }
      g.fillStyle = 'rgba(255,255,255,0.92)'; g.fillRect(CELL * 0.18, CELL * 0.14, CELL * 0.64, CELL * 0.18);
      g.fillStyle = 'rgba(20,20,20,0.75)'; g.fillRect(CELL * 0.24, CELL * 0.2, CELL * (0.25 + r() * 0.3), CELL * 0.06);
      g.fillStyle = 'rgba(255,255,255,0.7)'; for (let k = 0; k < 3; k++) g.fillRect(CELL * 0.2, CELL * (0.82 + k * 0.05), CELL * (0.3 + r() * 0.4), 3);
    } else if (i < 48) {
      // Etikett (Dosen, Flaschen, Farbeimer): weißes Feld mit Farbband
      const a = col(); g.fillStyle = '#f4f2ee'; g.fillRect(0, 0, CELL, CELL);
      g.fillStyle = a; g.fillRect(0, 0, CELL, CELL * 0.22); g.fillRect(0, CELL * 0.78, CELL, CELL * 0.22);
      g.beginPath(); g.arc(CELL / 2, CELL / 2, CELL * 0.16, 0, 7); g.fill();
    } else if (i < 56) {
      // Bilder: ruhige Landschaften (Himmel, Sonne, Hügel)
      const sky = g.createLinearGradient(0, 0, 0, CELL);
      const hue = Math.floor(r() * 360);
      sky.addColorStop(0, `hsl(${hue},55%,78%)`); sky.addColorStop(1, `hsl(${(hue + 40) % 360},60%,88%)`);
      g.fillStyle = sky; g.fillRect(0, 0, CELL, CELL);
      g.fillStyle = `hsl(${(hue + 180) % 360},70%,92%)`; g.beginPath(); g.arc(CELL * (0.25 + r() * 0.5), CELL * 0.35, CELL * 0.12, 0, 7); g.fill();
      for (let k = 0; k < 3; k++) {
        g.fillStyle = `hsl(${(hue + 100 + k * 12) % 360},${35 + k * 8}%,${55 - k * 12}%)`;
        g.beginPath(); g.moveTo(0, CELL);
        for (let x = 0; x <= CELL; x += 8) g.lineTo(x, CELL * (0.55 + k * 0.12) + Math.sin(x * 0.05 + k * 2 + r()) * 8);
        g.lineTo(CELL, CELL); g.fill();
      }
    } else {
      // Plakate mit kurzem Text
      const a = col(); g.fillStyle = a; g.fillRect(0, 0, CELL, CELL);
      g.fillStyle = '#ffffff'; g.fillRect(8, 8, CELL - 16, CELL - 16);
      g.fillStyle = a; g.fillRect(8, CELL - 40, CELL - 16, 32);
      g.fillStyle = '#1d2a24'; g.font = '600 19px Geist, ui-sans-serif, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const words = POSTERS[i - 56]!.split(' ');
      const half = Math.ceil(words.length / 2);
      g.fillText(words.slice(0, half).join(' '), CELL / 2, 40, CELL - 24); g.fillText(words.slice(half).join(' '), CELL / 2, 66, CELL - 24);
    }
    g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// ───────────────────────── Materialien ─────────────────────────
// Innen ist alles im Schatten der oberen Geschosse: eine warme Grundhelligkeit (wie indirektes Licht von Lampen und Decke)
// kommt als Eigenleuchten dazu, abhängig von der Farbe der Fläche.
const FILL = { value: new THREE.Color(0.17, 0.14, 0.11) };
function filled<T extends THREE.MeshStandardMaterial>(m: T, k: number): T {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uFill = FILL;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uFill;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uFill * ${k.toFixed(2)};`);
  };
  m.customProgramCacheKey = () => `fill-${k}`;
  return m;
}
function materials(): Record<IP, THREE.Material> {
  return {
    paint: filled(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 }), 1),
    gloss: filled(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.24, clearcoat: 0.6, clearcoatRoughness: 0.15 }), 1),
    metal: filled(new THREE.MeshStandardMaterial({ color: 0xc9ced6, roughness: 0.3, metalness: 0.9, envMapIntensity: 1.2 }), 0.4),
    dark: filled(new THREE.MeshStandardMaterial({ color: 0x2a2e34, roughness: 0.5, metalness: 0.4 }), 0.5),
    clear: new THREE.MeshPhysicalMaterial({ color: 0xdfe9ee, roughness: 0.02, metalness: 0, transparent: true, opacity: 0.07, envMapIntensity: 1.0, depthWrite: false }),
    warm: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffd7a0, emissiveIntensity: 3.2, roughness: 1 }),
    cool: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xbfefff, emissiveIntensity: 2.2, roughness: 1 }),
    fire: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xff7a2a, emissiveIntensity: 5, roughness: 1 }),
    pack: filled(new THREE.MeshStandardMaterial({ map: atlas(), roughness: 0.55 }), 1),
  };
}

// ───────────────────────── Baukasten ─────────────────────────
class Kit {
  geo = new Map<IP, THREE.BufferGeometry[]>();
  solids: { x: number; z: number; rot: number; w: number; d: number }[] = [];
  browse: { p: THREE.Vector3; face: number; look: THREE.Vector3; via: THREE.Vector3; pose?: Pose }[] = [];
  seats: { p: THREE.Vector3; face: number }[] = [];
  extra: THREE.Object3D[] = [];
  m = new THREE.Matrix4();
  private stack: THREE.Matrix4[] = [];
  constructor(public rnd: () => number) {}
  /** Teil mit einem Feld aus dem Bild-Atlas (Verpackung, Etikett, Bild, Plakat) */
  pack(g: THREE.BufferGeometry, cell: number) {
    const gg = g.index ? g.toNonIndexed() : g;
    for (const n of Object.keys(gg.attributes)) if (n !== 'position' && n !== 'normal' && n !== 'uv') gg.deleteAttribute(n);
    const uv = gg.attributes.uv as THREE.BufferAttribute;
    const cx = cell % ATLAS_N, cy = Math.floor(cell / ATLAS_N), e = 0.04;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (cx + e + uv.getX(i) * (1 - 2 * e)) / ATLAS_N, 1 - (cy + e + (1 - uv.getY(i)) * (1 - 2 * e)) / ATLAS_N);
    gg.applyMatrix4(this.m);
    let l = this.geo.get('pack'); if (!l) this.geo.set('pack', (l = []));
    l.push(gg);
  }
  cell(range: readonly [number, number]) { return range[0] + Math.floor(this.rnd() * (range[1] - range[0])); }
  add(part: IP, g: THREE.BufferGeometry, hex?: number, jit = 0.04) {
    const gg = g.index ? g.toNonIndexed() : g;
    for (const n of Object.keys(gg.attributes)) if (n !== 'position' && n !== 'normal' && n !== 'color') gg.deleteAttribute(n);
    if (part === 'paint' || part === 'gloss') { if (hex !== undefined || !gg.attributes.color) tint(gg, hex ?? 0xffffff, jit, this.rnd); }
    else if (gg.attributes.color) gg.deleteAttribute('color');
    gg.applyMatrix4(this.m);
    let l = this.geo.get(part); if (!l) this.geo.set(part, (l = []));
    l.push(gg);
  }
  /** in ein verschobenes/gedrehtes Teil-Koordinatensystem wechseln */
  at(x: number, z: number, rot: number, fn: () => void, y = 0) {
    this.stack.push(this.m.clone());
    this.m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(Y, rot), ONE));
    fn();
    this.m = this.stack.pop()!;
  }
  rot() { const e = this.m.elements; return Math.atan2(e[8]!, e[0]!); }
  p(x: number, z: number, y = 0) { return new THREE.Vector3(x, y, z).applyMatrix4(this.m); }
  solid(x: number, z: number, w: number, d: number) { const c = this.p(x, z); this.solids.push({ x: c.x, z: c.z, rot: this.rot(), w, d }); }
  /** Stöber-Platz: Figur steht bei (x,z), schaut zu look, kommt über via */
  spot(x: number, z: number, face: number, look: [number, number, number], via: [number, number], pose?: Pose) {
    this.browse.push({ p: this.p(x, z), face: face + this.rot(), look: this.p(look[0], look[2], look[1]), via: this.p(via[0], via[1]), pose });
  }
  seat(x: number, z: number, face: number) { this.seats.push({ p: this.p(x, z), face: face + this.rot() }); }
}

const cyl = (r: number, h: number, x: number, y: number, z: number, seg = 12, rTop = r) => new THREE.CylinderGeometry(rTop, r, h, seg).translate(x, y + h / 2, z);
const ball = (r: number, x: number, y: number, z: number, sy = 1, detail = 0) => new THREE.IcosahedronGeometry(r, detail).scale(1, sy, 1).translate(x, y, z);
const pick = <T,>(a: T[], r: () => number) => a[Math.floor(r() * a.length)]!;

const PACK = [0xe63946, 0xf1faee, 0xa8dadc, 0x457b9d, 0xffb703, 0xfb8500, 0x2a9d8f, 0xe9c46a, 0xf4a261, 0x264653, 0x8ecae6, 0xd62828, 0xffffff, 0x6a994e, 0xbc4749, 0xcdb4db];
const FRUIT = [0xd62828, 0x7cb518, 0xff9f1c, 0xffd60a, 0x3a5a40, 0x9d0208, 0xf77f00, 0x6a994e, 0x7b2cbf];
const FLOWERS = [0xff6fa8, 0xffffff, 0xffd60a, 0xe63946, 0xb5179e, 0xff9f1c, 0xf8c8dc, 0xcdb4db, 0x8ecae6];
const BREAD = [0xc68642, 0xa0632a, 0xd9a066, 0x8b5a2b, 0xe0b070];

/** Warenreihe auf einem Regalboden entlang x: Gruppen gleicher Packungen (wie im echten Laden) */
function goods(k: Kit, x0: number, x1: number, y: number, z: number, depth: number, hMax: number, pal = PACK) {
  let x = x0;
  while (x < x1 - 0.08) {
    const col = pick(pal, k.rnd), w = 0.08 + k.rnd() * 0.16, h = hMax * (0.45 + k.rnd() * 0.55), d = depth * (0.6 + k.rnd() * 0.4);
    const n = 1 + Math.floor(k.rnd() * 4);
    const round = k.rnd() < 0.25;
    const printed = pal === PACK; // Supermarkt/Baumarkt: bedruckte Packungen aus dem Atlas
    const cell = round ? k.cell(CELLS.label) : k.cell(CELLS.pack);
    for (let i = 0; i < n && x + w < x1; i++) {
      if (printed) k.pack(round ? cyl(w / 2, h, x + w / 2, y, z, 10) : box(w, h, d, x + w / 2, y, z), cell);
      else k.add('paint', round ? cyl(w / 2, h, x + w / 2, y, z, 8) : box(w, h, d, x + w / 2, y, z), col, 0.03);
      x += w + 0.012;
    }
    x += 0.03;
  }
}
function bottles(k: Kit, x0: number, x1: number, y: number, z: number, pal: number[]) {
  for (let x = x0 + 0.05; x < x1 - 0.05; x += 0.1) {
    const col = pick(pal, k.rnd);
    k.add('gloss', cyl(0.036, 0.2, x, y, z, 8), col, 0.05);
    k.pack(cyl(0.037, 0.08, x, y + 0.06, z, 8), k.cell(CELLS.label));
    k.add('gloss', cyl(0.014, 0.07, x, y + 0.2, z, 6, 0.012), col, 0.05);
  }
}
function heap(k: Kit, x: number, y: number, z: number, w: number, d: number, col: number, r = 0.05) {
  for (let layer = 0; layer < 2; layer++) {
    const s = r * 1.9, nx = Math.floor((w - layer * s) / s), nz = Math.floor((d - layer * s) / s);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const px = x - w / 2 + s / 2 + layer * s / 2 + i * s + (k.rnd() - 0.5) * 0.015, pz = z - d / 2 + s / 2 + layer * s / 2 + j * s + (k.rnd() - 0.5) * 0.015;
      k.add('paint', ball(r * (0.9 + k.rnd() * 0.2), px, y + r + layer * r * 1.5, pz, 0.95), col, 0.06);
    }
  }
}
function plant(k: Kit, x: number, z: number, s: number, pot = 0xf2f1ee) {
  k.add('gloss', cyl(0.24 * s, 0.5 * s, x, 0, z, 16, 0.28 * s), pot, 0.02);
  for (let i = 0; i < 7; i++) {
    const a = k.rnd() * Math.PI * 2, r = k.rnd() * 0.25 * s;
    k.add('paint', ball((0.22 + k.rnd() * 0.14) * s, x + Math.cos(a) * r, (0.6 + k.rnd() * 0.7) * s, z + Math.sin(a) * r, 0.85, 1), pick([0x3f7d34, 0x4f8f3a, 0x2f6a35, 0x5e9c3f], k.rnd), 0.1);
  }
  k.solid(x, z, 0.6 * s, 0.6 * s);
}
function pendant(k: Kit, x: number, z: number, H: number, drop: number, shade: number) {
  k.add('dark', cyl(0.006, drop, x, H - drop, z, 4));
  k.add('gloss', cyl(0.2, 0.18, x, H - drop - 0.16, z, 18, 0.05), shade, 0.02);
  k.add('warm', ball(0.055, x, H - drop - 0.15, z, 1, 1));
}
function chair(k: Kit, x: number, z: number, face: number, col: number) {
  k.at(x, z, face, () => {
    k.add('gloss', box(0.44, 0.05, 0.44, 0, 0.42, 0), col, 0.02);
    k.add('gloss', box(0.44, 0.42, 0.05, 0, 0.47, -0.21), col, 0.02);
    for (const [a, b] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]] as const) k.add('metal', box(0.025, 0.42, 0.025, a, 0, b));
  });
}
function roundTable(k: Kit, x: number, z: number, r: number, top: number, cloth = false) {
  if (cloth) k.add('paint', cyl(r + 0.06, 0.74, x, 0.02, z, 24), 0xfbfaf6, 0.01);
  else { k.add('dark', cyl(0.035, 0.72, x, 0, z, 8)); k.add('dark', cyl(0.22, 0.03, x, 0, z, 16)); }
  k.add('gloss', cyl(r, 0.035, x, 0.72, z, 24), top, 0.02);
  k.solid(x, z, r * 2 + 0.1, r * 2 + 0.1);
}
function cup(k: Kit, x: number, z: number, y = 0.755) { k.add('gloss', cyl(0.04, 0.08, x, y, z, 10, 0.045), 0xffffff, 0.01); k.add('gloss', cyl(0.07, 0.008, x, y, z, 12), 0xffffff, 0.01); }

/** Tafel/Menü als Leuchtbild (englisch) */
function board(title: string, lines: string[], bg: string, fg: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 320;
  const g = c.getContext('2d')!;
  g.fillStyle = bg; g.fillRect(0, 0, 512, 320);
  g.fillStyle = accent; g.font = '600 40px Geist, ui-sans-serif, system-ui, sans-serif'; g.textBaseline = 'top';
  g.fillText(title, 28, 24);
  g.font = '400 26px Geist, ui-sans-serif, system-ui, sans-serif'; g.fillStyle = fg;
  lines.forEach((l, i) => {
    const [a, b] = l.split('|');
    g.fillText(a!, 28, 92 + i * 42);
    if (b) { g.textAlign = 'right'; g.fillText(b, 484, 92 + i * 42); g.textAlign = 'left'; }
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function signBoard(text: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 320;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 512, 320);
  g.fillStyle = accent; g.fillRect(0, 0, 512, 26);
  g.fillStyle = '#1d2a24'; g.font = '600 76px Geist, ui-sans-serif, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 178, 470);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function hangBoard(k: Kit, tex: THREE.CanvasTexture, x: number, y: number, z: number, w: number, rot = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.625), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: new THREE.Color(0.85, 0.85, 0.85) }));
  const p = k.p(x, z, y); m.position.copy(p); m.rotation.y = k.rot() + rot;
  if (rot) m.position.add(new THREE.Vector3(Math.sin(k.rot() + rot) * 0.004, 0, Math.cos(k.rot() + rot) * 0.004));
  k.extra.push(m);
}

// ───────────────────────── Einrichtung je Art ─────────────────────────
interface Ctx { W: number; D: number; R: number; H: number; hw: number; hd: number; spots: { x: number; z: number; face: number; id: string }[]; staff: { x: number; z: number; dur: number; face?: number; pose?: Pose; look?: [number, number, number] }[][]; }

function gondola(k: Kit, L: number) {
  k.add('gloss', box(L, 0.12, 0.95, 0, 0, 0), 0xf2f1ee, 0.01);
  k.add('gloss', box(L, 1.72, 0.04, 0, 0.12, 0), 0xe6e3dc, 0.01);
  for (const side of [-1, 1]) for (const y of [0.12, 0.5, 0.88, 1.26]) {
    k.add('metal', box(L - 0.04, 0.022, 0.44, 0, y, side * 0.24));
    goods(k, -L / 2 + 0.04, L / 2 - 0.04, y + 0.022, side * 0.24, 0.34, y < 0.2 ? 0.34 : 0.3);
  }
  for (const s of [-1, 1]) {
    k.add('gloss', box(0.04, 1.86, 0.97, s * L / 2, 0, 0), 0xffffff, 0.01);
    // Aufsteller am Regalkopf: Plakat + kleiner Warenstapel
    k.pack(box(0.02, 0.7, 0.62, s * (L / 2 + 0.025), 1.0, 0), k.cell(CELLS.poster));
    k.add('gloss', box(0.32, 0.5, 0.8, s * (L / 2 + 0.2), 0, 0), 0xf2f1ee, 0.01);
    for (let i = 0; i < 6; i++) k.pack(box(0.13, 0.2, 0.13, s * (L / 2 + 0.2) + ((i % 2) - 0.5) * 0.15, 0.5, -0.3 + Math.floor(i / 2) * 0.3), k.cell(CELLS.pack));
  }
  k.add('cool', box(L, 0.025, 0.05, 0, 1.84, 0));
  k.solid(0, 0, L + 0.6, 1.0);
}
function fridge(k: Kit, L: number) {
  // Kühlregal mit Glastüren: Front zeigt nach +z
  k.add('gloss', box(L, 2.15, 0.06, 0, 0, -0.37), 0xf2f1ee, 0.01);
  k.add('gloss', box(L, 0.16, 0.8, 0, 0, 0), 0xf2f1ee, 0.01);
  k.add('gloss', box(L, 0.12, 0.8, 0, 2.03, 0), 0xf2f1ee, 0.01);
  k.add('paint', box(L - 0.04, 1.86, 0.02, 0, 0.16, -0.33), 0xe8f2f6, 0.01);
  for (const y of [0.16, 0.6, 1.04, 1.48]) {
    k.add('metal', box(L - 0.04, 0.02, 0.62, 0, y, -0.02));
    if (k.rnd() < 0.5) bottles(k, -L / 2, L / 2, y + 0.02, -0.05, [0xffffff, 0xa8dadc, 0xffb703, 0x2a9d8f, 0xe63946, 0x90be6d]);
    else goods(k, -L / 2 + 0.05, L / 2 - 0.05, y + 0.02, -0.05, 0.4, 0.3, [0xffffff, 0xf1faee, 0x8ecae6, 0xffd166, 0x90be6d, 0xef476f]);
  }
  const n = Math.max(1, Math.round(L / 0.9));
  for (let i = 0; i <= n; i++) { const x = -L / 2 + (i * L) / n; k.add('cool', box(0.03, 1.86, 0.03, x, 0.16, 0.36)); k.add('metal', box(0.03, 0.5, 0.04, x + 0.06, 0.9, 0.4)); }
  k.add('clear', box(L, 1.86, 0.02, 0, 0.16, 0.38));
  k.add('cool', box(L - 0.1, 0.03, 0.05, 0, 2.0, 0.3));
  k.solid(0, 0, L + 0.05, 0.85);
}
function produce(k: Kit, L: number) {
  // zweistufiger Holztisch mit schräg gestellten Kisten voller Obst und Gemüse (lang entlang x)
  k.add('paint', box(L, 0.7, 1.3, 0, 0, 0), 0xb07a4a, 0.05);
  k.add('paint', box(L, 0.25, 0.6, 0, 0.7, -0.2), 0xb07a4a, 0.05);
  const n = Math.max(2, Math.floor(L / 0.62));
  for (let i = 0; i < n; i++) {
    const x = -L / 2 + 0.31 + i * ((L - 0.62) / Math.max(1, n - 1));
    for (const [z, y] of [[0.42, 0.7], [-0.32, 0.95]] as const) {
      k.add('paint', box(0.56, 0.1, 0.5, x, y, z), 0xc8935e, 0.06);
      heap(k, x, y + 0.06, z, 0.48, 0.42, pick(FRUIT, k.rnd), 0.04 + k.rnd() * 0.018);
    }
  }
  k.solid(0, 0, L + 0.1, 1.4);
}
function checkout(k: Kit) {
  k.add('gloss', box(2.0, 0.86, 0.7, 0, 0, 0), 0xf4f2ee, 0.01);
  k.add('dark', box(1.3, 0.02, 0.46, -0.3, 0.86, 0));
  k.add('dark', box(0.3, 0.24, 0.02, 0.7, 0.95, -0.15));
  k.add('cool', box(0.27, 0.2, 0.005, 0.7, 0.97, -0.162));
  k.add('dark', box(0.1, 0.03, 0.16, 0.45, 0.86, 0.2));
  k.add('cool', box(1.9, 0.02, 0.02, 0, 0.12, 0.36));
  k.solid(0, 0, 2.1, 0.8);
}

function grocery(k: Kit, c: Ctx) {
  const { hw, hd } = c;
  // Kühlregale an der Rückwand
  for (const x of [-3.75, 3.75]) k.at(x, -hd + 0.5, 0, () => fridge(k, 7.3));
  // Gänge von vorn nach hinten: Regale bei ±4.3 und ±7.6, Obstinsel in der Mitte
  const crossZ = 2.9;
  for (const gx of [-7.6, -4.3, 4.3, 7.6]) {
    k.at(gx, -1.2, Math.PI / 2, () => gondola(k, 5.4));
    for (const side of [-1, 1]) {
      const ax = gx + side * 1.05;
      if (Math.abs(ax) > hw - 1.2) continue;
      for (const z of [-3.0, -1.2, 0.6]) k.spot(ax, z, side > 0 ? -Math.PI / 2 : Math.PI / 2, [gx + side * 0.3, 1.1, z], [ax, crossZ], k.rnd() < 0.35 ? 'reach' : undefined);
    }
  }
  k.at(0, -1.0, Math.PI / 2, () => produce(k, 3.4));
  for (const side of [-1, 1]) for (const z of [-2.0, 0.0]) k.spot(side * 1.35, z, side > 0 ? -Math.PI / 2 : Math.PI / 2, [side * 0.4, 0.95, z], [side * 2.25, crossZ]);
  for (const ax of [-5.95, -2.25, 2.25, 5.95]) k.spot(ax, -hd + 1.6, Math.PI, [ax, 1.2, -hd + 0.4], [ax, crossZ], 'reach');
  // Kassen vorn links, Brotregal vorn rechts
  for (const x of [-7.6, -4.2]) k.at(x, 4.5, 0, () => checkout(k));
  c.staff.push([{ x: -7.2, z: 5.25, dur: 30, face: Math.PI, pose: 'work' }]);
  c.staff.push([{ x: -3.8, z: 5.25, dur: 18, face: Math.PI, pose: 'work' }, { x: -2.7, z: 5.25, dur: 0 }, { x: -2.6, z: 3.4, dur: 0 }, { x: -2.25, z: -1.5, dur: 9, face: -Math.PI / 2, pose: 'reach', look: [-3.9, 1.2, -1.5] }, { x: -2.6, z: 3.4, dur: 0 }, { x: -2.7, z: 5.25, dur: 0 }]);
  // Brotregal (offen zum Gang hin, Rückwand zum Fenster)
  k.at(6.6, 4.6, Math.PI, () => {
    k.add('paint', box(2.6, 1.6, 0.05, 0, 0, -0.25), 0xb07a4a, 0.04);
    for (const sx of [-1.3, 1.3]) k.add('paint', box(0.05, 1.6, 0.5, sx, 0, 0), 0xb07a4a, 0.04);
    for (const y of [0.25, 0.7, 1.15]) {
      k.add('paint', box(2.6, 0.04, 0.5, 0, y, 0).rotateX(0.12), 0x9c6b43, 0.04);
      for (let i = 0; i < 9; i++) k.add('paint', ball(0.11, -1.1 + i * 0.27, y + 0.1, 0.02 + (i % 2) * 0.12, 0.6, 1), pick(BREAD, k.rnd), 0.06);
    }
    k.solid(0, 0, 2.7, 0.6);
  });
  k.spot(6.6, 3.6, 0, [6.6, 1.0, 4.6], [6.6, crossZ]);
  // Hängeschilder über den Gängen
  const signs: [string, number][] = [['Pantry', -5.95], ['Fruit & Veg', 0], ['Drinks', 5.95]];
  for (const [t, x] of signs) {
    hangBoard(k, signBoard(t, '#3d7a55'), x, c.H - 0.75, -1.2, 1.3);
    hangBoard(k, signBoard(t, '#3d7a55'), x, c.H - 0.75, -1.2, 1.3, Math.PI);
    k.add('dark', cyl(0.004, 0.4, x - 0.5, c.H - 0.4, -1.2, 3)); k.add('dark', cyl(0.004, 0.4, x + 0.5, c.H - 0.4, -1.2, 3));
  }
  plant(k, -hw + 2.2, hd - 1.2, 1.3); plant(k, hw - 2.2, hd - 1.2, 1.3);
  // Stapel Einkaufskörbe neben der Tür
  for (let i = 0; i < 6; i++) {
    const y = i * 0.07;
    k.add('gloss', box(0.5, 0.05, 0.35, 2.0, y, hd - 1.0), 0x2a9d8f, 0.02);
    for (const sz of [-1, 1]) k.add('gloss', box(0.5, 0.2, 0.02, 2.0, y, hd - 1.0 + sz * 0.17), 0x2a9d8f, 0.02);
    for (const sx of [-1, 1]) k.add('gloss', box(0.02, 0.2, 0.35, 2.0 + sx * 0.24, y, hd - 1.0), 0x2a9d8f, 0.02);
  }
  k.add('dark', box(0.02, 0.18, 0.3, 2.0, 0.6, hd - 1.0));
  k.solid(2.0, hd - 1.0, 0.6, 0.45);
}

function florist(k: Kit, c: Ctx) {
  const { hw, hd, H } = c;
  // Stufenregale mit Eimern voller Blumen an beiden Seiten
  for (const side of [-1, 1]) k.at(side * (hw - 1.05), -0.6, side * -Math.PI / 2, () => {
    // drei Stufen: vorn niedrig, hinten hoch (lokal +z zeigt in den Raum)
    for (let t = 0; t < 3; t++) k.add('paint', box(3.6, 0.28 + t * 0.3, 0.42, 0, 0, 0.42 - t * 0.42), 0xc8935e, 0.04);
    for (let t = 0; t < 3; t++) for (let i = 0; i < 6; i++) {
      const x = -1.5 + i * 0.6, y = 0.28 + t * 0.3, z = 0.42 - t * 0.42;
      k.add('gloss', cyl(0.15, 0.3, x, y, z, 12, 0.17), pick([0xd9dde2, 0x9aa3ad, 0xf2f1ee], k.rnd), 0.02);
      const col = pick(FLOWERS, k.rnd);
      for (let f = 0; f < 9; f++) {
        const a = k.rnd() * Math.PI * 2, r = k.rnd() * 0.11, hh = 0.35 + k.rnd() * 0.25;
        k.add('paint', cyl(0.006, hh, x + Math.cos(a) * r * 0.5, y + 0.25, z + Math.sin(a) * r * 0.5, 3), 0x4f8f3a, 0.05);
        k.add('paint', ball(0.045 + k.rnd() * 0.02, x + Math.cos(a) * r, y + 0.25 + hh, z + Math.sin(a) * r, 0.8), col, 0.1);
      }
    }
    k.solid(0, 0, 3.7, 1.3);
    for (const x of [-1.2, 0, 1.2]) k.spot(x, 1.25, Math.PI, [x, 0.9, 0], [x * 0.3, 2.0]);
  });
  // Arbeitstisch in der Mitte mit Sträußen, Papierrolle
  k.add('paint', box(2.1, 0.05, 1.05, 0, 0.84, 0.6), 0xd9b48a, 0.03);
  for (const [lx, lz] of [[-0.95, 0.15], [0.95, 0.15], [-0.95, 1.05], [0.95, 1.05]] as const) k.add('metal', box(0.05, 0.84, 0.05, lx, 0, lz));
  k.add('paint', box(1.9, 0.03, 0.9, 0, 0.25, 0.6), 0xc8935e, 0.03);
  for (let i = 0; i < 5; i++) k.add('paint', new THREE.CylinderGeometry(0.05, 0.05, 0.85, 10).rotateZ(Math.PI / 2).translate(0, 0.33, 0.25 + i * 0.16), pick([0xe8d5c4, 0xf2b5c4, 0xcfe3c8, 0xffffff], k.rnd), 0.02);
  for (let i = 0; i < 4; i++) {
    const x = -0.7 + i * 0.47;
    k.add('paint', new THREE.ConeGeometry(0.12, 0.38, 10).rotateX(Math.PI).translate(x, 1.05, 0.65), 0xf6efe4, 0.02);
    for (let f = 0; f < 6; f++) k.add('paint', ball(0.05, x + (k.rnd() - 0.5) * 0.14, 1.28 + k.rnd() * 0.08, 0.65 + (k.rnd() - 0.5) * 0.14, 0.8), pick(FLOWERS, k.rnd), 0.1);
  }
  k.add('paint', new THREE.CylinderGeometry(0.07, 0.07, 0.9, 12).rotateZ(Math.PI / 2).translate(0.5, 0.93, 0.3), 0xe8d5c4, 0.02);
  k.solid(0, 0.6, 2.1, 1.1);
  // Theke hinten, Regal mit Topfpflanzen an der Rückwand
  k.add('paint', box(2.6, 0.95, 0.7, 0, 0, -3.2), 0xf2f1ee, 0.01);
  k.add('paint', box(2.6, 0.04, 0.74, 0, 0.95, -3.2), 0xc08a5a, 0.03);
  k.solid(0, -3.2, 2.7, 0.8);
  k.add('paint', box(4.4, 0.04, 0.4, 0, 1.4, -hd + 0.3), 0xc08a5a, 0.03);
  k.add('paint', box(4.4, 0.04, 0.4, 0, 1.9, -hd + 0.3), 0xc08a5a, 0.03);
  for (const y of [1.44, 1.94]) for (let i = 0; i < 6; i++) { const x = -1.9 + i * 0.76; k.add('gloss', cyl(0.1, 0.16, x, y, -hd + 0.3, 10, 0.12), 0xd98e5f, 0.05); k.add('paint', ball(0.16, x, y + 0.3, -hd + 0.3, 0.9, 1), 0x4f8f3a, 0.12); }
  c.staff.push([{ x: 0.3, z: -3.95, dur: 14, face: 0, pose: 'work' }, { x: 1.7, z: -3.9, dur: 0 }, { x: 1.7, z: -1.2, dur: 0 }, { x: 0.2, z: -0.3, dur: 10, face: 0, pose: 'work', look: [0.2, 0.9, 0.6] }, { x: 1.7, z: -1.2, dur: 0 }, { x: 1.7, z: -3.9, dur: 0 }]);
  // Hängepflanzen
  for (const [x, z] of [[-2.2, -1.5], [2.2, -1.5], [-2.0, 2.4], [2.0, 2.4]] as const) {
    k.add('dark', cyl(0.005, 0.8, x, H - 0.8, z, 3));
    k.add('gloss', ball(0.13, x, H - 0.92, z, 0.7, 1), 0xf2f1ee, 0.02);
    for (let i = 0; i < 9; i++) k.add('paint', ball(0.06 + k.rnd() * 0.04, x + (k.rnd() - 0.5) * 0.26, H - 0.95 - k.rnd() * 0.55, z + (k.rnd() - 0.5) * 0.26, 1.3, 1), pick([0x3f7d34, 0x4f8f3a, 0x5e9c3f], k.rnd), 0.12);
  }
  // draußen vor der Tür: Eimer mit Blumen
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) {
    const x = sx * (1.7 + i * 0.5), z = hd + 0.55;
    k.add('gloss', cyl(0.16, 0.34, x, 0, z, 12, 0.18), 0x9aa3ad, 0.02);
    const col = pick(FLOWERS, k.rnd);
    for (let f = 0; f < 10; f++) { const a = k.rnd() * 6.28, r = k.rnd() * 0.12; k.add('paint', ball(0.05, x + Math.cos(a) * r, 0.75 + k.rnd() * 0.2, z + Math.sin(a) * r, 0.8), col, 0.1); }
    k.solid(x, z, 0.4, 0.4);
  }
}

function bakery(k: Kit, c: Ctx) {
  const { hw, hd } = c;
  // Glasvitrine mit Broten und Gebäck
  k.at(-0.3, -1.6, 0, () => {
    k.add('gloss', box(5.4, 0.9, 0.9, 0, 0, 0), 0xf4efe6, 0.01);
    k.add('paint', box(5.4, 0.04, 0.95, 0, 0.9, 0), 0xc08a5a, 0.03);
    k.add('clear', box(5.3, 0.45, 0.02, 0, 0.94, 0.38).rotateX(-0.25));
    k.add('clear', box(5.3, 0.02, 0.5, 0, 1.38, 0.08));
    k.add('warm', box(5.2, 0.02, 0.03, 0, 1.36, 0.1));
    for (let i = 0; i < 16; i++) { const x = -2.5 + i * 0.33; k.add('paint', ball(0.1, x, 1.02, 0.1 + (i % 2) * 0.12, 0.55, 1), pick(BREAD, k.rnd), 0.08); }
    for (let i = 0; i < 18; i++) { const x = -2.5 + i * 0.29; k.add('paint', ball(0.05, x, 0.97, -0.22, 0.6), pick([0xe9a56b, 0xf4d58d, 0x9c6644, 0xffffff], k.rnd), 0.08); }
    k.solid(0, 0, 5.5, 1.0);
  });
  // Rückwand: Holzregal mit Brotkörben, Ofen rechts, Kaffeemaschine links
  k.at(-0.7, -hd + 0.35, 0, () => {
    k.add('paint', box(4.6, 2.2, 0.5, 0, 0, 0), 0xb07a4a, 0.04);
    for (const y of [0.9, 1.3, 1.7]) {
      k.add('paint', box(4.4, 0.03, 0.45, 0, y, 0.05), 0x8b5a2b, 0.03);
      for (let i = 0; i < 8; i++) k.add('paint', ball(0.13, -1.9 + i * 0.54, y + 0.1, 0.1, 0.55, 1), pick(BREAD, k.rnd), 0.06);
    }
    k.add('gloss', box(4.6, 0.85, 0.55, 0, 0, 0.05), 0xf4efe6, 0.01);
    k.add('metal', box(0.55, 0.45, 0.45, -1.9, 0.85, 0.05));
    k.add('dark', box(0.4, 0.04, 0.3, -1.9, 0.85, 0.3));
    k.solid(0, 0, 4.7, 0.7);
  });
  k.at(hw - 2.6, -hd + 0.95, 0, () => {
    k.add('metal', box(1.6, 1.9, 1.2, 0, 0, 0));
    for (const y of [0.4, 0.95]) { k.add('dark', box(1.4, 0.4, 0.02, 0, y, 0.6)); k.add('fire', box(1.3, 0.05, 0.02, 0, y + 0.05, 0.61)); }
    k.solid(0, 0, 1.7, 1.3);
  });
  hangBoard(k, board('Crumb', ['Sourdough loaf|4.20', 'Rye with seeds|4.60', 'Croissant|1.90', 'Cinnamon bun|2.40', 'Flat white|3.10'], '#2b2622', '#f4ead9', '#f0d39a'), -0.8, 2.55, -hd + 0.62, 1.6);
  c.staff.push([{ x: 0.2, z: -2.55, dur: 16, face: 0, pose: 'work' }, { x: -2.6, z: -2.65, dur: 9, face: Math.PI, pose: 'work', look: [-2.7, 1.1, -hd + 0.4] }, { x: 1.6, z: -2.55, dur: 0 }, { x: hw - 2.6, z: -2.55, dur: 7, face: Math.PI, pose: 'reach', look: [hw - 2.6, 1.0, -hd + 1.6] }]);
  // Tischchen am Fenster
  for (const sx of [-1, 1]) {
    const x = sx * 3.1, z = 2.6;
    roundTable(k, x, z, 0.36, 0xf2f1ee);
    cup(k, x + 0.1, z);
    chair(k, x - 0.75, z, Math.PI / 2, 0xe9e2d6); k.seat(x - 0.72, z, Math.PI / 2);
    chair(k, x + 0.75, z, -Math.PI / 2, 0xe9e2d6); k.seat(x + 0.72, z, -Math.PI / 2);
  }
  k.spot(1.8, -0.4, Math.PI, [1.8, 1.0, -1.6], [1.8, 1.0]);
  k.spot(-2.0, -0.5, Math.PI, [-2.0, 1.0, -1.6], [-2.0, 1.0]);
  plant(k, hw - 1.3, hd - 1.3, 1.1); plant(k, -hw + 1.3, hd - 1.3, 1.1);
}

function hardware(k: Kit, c: Ctx) {
  const { hw, hd } = c;
  // hohe Wandregale hinten mit Kartons und Farbeimern
  k.at(0, -hd + 0.45, 0, () => {
    const L = 10;
    for (const x of [-L / 2, -L / 4, 0, L / 4, L / 2]) k.add('dark', box(0.06, 2.6, 0.7, x, 0, 0));
    for (const y of [0.1, 0.75, 1.4, 2.05]) {
      k.add('metal', box(L, 0.03, 0.7, 0, y, 0));
      if (y > 1) goods(k, -L / 2 + 0.1, L / 2 - 0.1, y + 0.03, 0, 0.55, 0.45, [0xc8a27a, 0xb8916a, 0xd9b48a, 0xe63946, 0x457b9d]);
      else for (let x = -L / 2 + 0.2; x < L / 2 - 0.15; x += 0.26) { const zz = (k.rnd() - 0.5) * 0.3; k.pack(cyl(0.11, 0.24, x, y + 0.03, zz, 14), k.cell(CELLS.label)); k.add('metal', cyl(0.112, 0.012, x, y + 0.27, zz, 14)); }
    }
    k.solid(0, 0, L + 0.1, 0.8);
  });
  for (const ax of [-3.6, 0, 3.6]) k.spot(ax, -hd + 1.6, Math.PI, [ax, 1.1, -hd + 0.4], [ax, 2.8], 'reach');
  // Gänge
  for (const gx of [-1.8, 1.8, 5.4]) {
    k.at(gx, -1.4, Math.PI / 2, () => gondola(k, 4.6));
  }
  for (const [x, f] of [[-0.75, -Math.PI / 2], [2.85, -Math.PI / 2], [-2.85, Math.PI / 2], [4.35, Math.PI / 2]] as const) for (const z of [-2.6, -0.4]) k.spot(x, z, f, [x + Math.sin(f) * 0.75, 1.1, z], [x, 2.8]);
  // Lochwand mit Werkzeug (frei stehend links)
  k.at(-5.6, -1.4, Math.PI / 2, () => {
    k.add('paint', box(4.4, 2.0, 0.06, 0, 0.1, 0), 0xd9b48a, 0.02);
    k.add('dark', box(4.5, 0.1, 0.6, 0, 0, 0));
    for (const side of [-1, 1]) for (let i = 0; i < 12; i++) for (let j = 0; j < 4; j++) {
      const x = -1.95 + i * 0.36, y = 0.45 + j * 0.42, z = side * 0.06;
      const kind = (i + j) % 3;
      if (kind === 0) { k.add('dark', box(0.03, 0.26, 0.03, x, y, z)); k.add('metal', box(0.12, 0.04, 0.04, x, y + 0.24, z)); }
      else if (kind === 1) k.add('metal', box(0.04, 0.24, 0.015, x, y, z));
      else k.add('gloss', box(0.16, 0.12, 0.07, x, y + 0.08, z), pick([0xffb703, 0xe63946, 0x2a9d8f], k.rnd), 0.03);
    }
    k.solid(0, 0, 4.5, 0.7);
    for (const z of [-1.2, 1.2]) k.spot(z, 0.95, Math.PI, [z, 1.2, 0], [-4.2, 0.95]);
  });
  // Theke vorn rechts, Werkbank vorn links mit Leiter
  k.at(5.2, 4.3, 0, () => checkout(k));
  c.staff.push([{ x: 5.6, z: 5.05, dur: 20, face: Math.PI, pose: 'work' }, { x: 6.7, z: 5.05, dur: 0 }, { x: 7.0, z: 2.6, dur: 0 }, { x: 6.65, z: -1.3, dur: 10, face: -Math.PI / 2, pose: 'reach', look: [5.9, 1.3, -1.3] }, { x: 7.0, z: 2.6, dur: 0 }, { x: 6.7, z: 5.05, dur: 0 }]);
  k.at(-5.4, 4.3, 0, () => {
    k.add('paint', box(2.4, 0.9, 0.9, 0, 0, 0), 0xc08a5a, 0.03);
    k.add('gloss', box(0.4, 0.22, 0.25, -0.6, 0.9, 0), 0xffb703, 0.02);
    k.add('metal', box(0.5, 0.05, 0.05, 0.3, 0.9, 0.1));
    for (const z of [-0.2, 0.2]) k.add('metal', box(0.05, 2.0, 0.05, 1.45, 0, z));
    for (let i = 0; i < 6; i++) k.add('metal', box(0.05, 0.03, 0.42, 1.45, 0.3 + i * 0.3, 0));
    k.solid(0, 0, 2.5, 1.0);
  });
  plant(k, hw - 2.3, hd - 1.0, 1.2);
}

function cafe(k: Kit, c: Ctx, name: string) {
  const { W, hw, hd, H } = c;
  const cz = -hd + 1.8;
  const L = Math.min(6.2, W - 6);
  // Theke mit Siebträger, Mühle, Kuchenvitrine; Regal und Menütafel an der Rückwand
  k.at(-0.4, cz, 0, () => {
    k.add('paint', box(L, 1.02, 0.7, 0, 0, 0), 0x9c6b43, 0.03);
    for (let i = 0; i < Math.floor(L / 0.18); i++) k.add('paint', box(0.06, 0.95, 0.02, -L / 2 + 0.1 + i * 0.18, 0.03, 0.36), 0x7a5232, 0.05);
    k.add('gloss', box(L + 0.1, 0.05, 0.78, 0, 1.02, 0), 0xf2f1ee, 0.01);
    k.at(-1.55, 0, 0, () => {
      k.add('metal', box(0.75, 0.45, 0.5, 0, 1.07, -0.05));
      k.add('dark', box(0.75, 0.05, 0.5, 0, 1.52, -0.05));
      for (const x of [-0.2, 0.2]) k.add('dark', box(0.06, 0.08, 0.14, x, 1.2, 0.24));
      k.add('metal', cyl(0.07, 0.35, 0.65, 1.07, -0.05, 10));
      k.add('dark', cyl(0.06, 0.12, 0.65, 1.42, -0.05, 10, 0.09));
      for (let i = 0; i < 5; i++) cup(k, -0.25 + i * 0.12, 0.2, 1.52 + 0.005);
    });
    k.at(L / 2 - 0.8, 0, 0, () => {
      k.add('clear', box(1.2, 0.42, 0.55, 0, 1.07, 0));
      k.add('warm', box(1.1, 0.02, 0.03, 0, 1.47, 0.0));
      for (let i = 0; i < 6; i++) k.add('paint', cyl(0.08, 0.07, -0.42 + (i % 3) * 0.42, 1.08 + Math.floor(i / 3) * 0.17, -0.12 + (i % 2) * 0.22, 14), pick([0x6f4518, 0xf4d58d, 0xe76f51, 0xffffff, 0xb5179e], k.rnd), 0.06);
    });
    k.solid(0, 0, L + 0.15, 0.85);
  });
  k.add('paint', box(L + 1, 0.04, 0.32, -0.4, 1.75, -hd + 0.26), 0x9c6b43, 0.03);
  for (const y of [1.75, 2.2 - 0.05]) if (y < 1.8) {
    for (let x = -0.4 - (L + 1) / 2 + 0.25; x < -0.4 + (L + 1) / 2 - 0.2; x += 0.16 + k.rnd() * 0.1) {
      if (k.rnd() < 0.55) k.pack(box(0.12, 0.2, 0.08, x, y + 0.04, -hd + 0.26), k.cell(CELLS.pack)); // Kaffeetüten
      else { k.add('clear', cyl(0.05, 0.16, x, y + 0.04, -hd + 0.26, 10)); k.add('paint', cyl(0.045, 0.1, x, y + 0.04, -hd + 0.26, 10), pick([0x6f4518, 0x3b2416, 0xd9b48a, 0x2d6a4f], k.rnd), 0.05); k.add('paint', cyl(0.052, 0.02, x, y + 0.2, -hd + 0.26, 10), 0x9c6b43, 0.03); }
    }
  }
  hangBoard(k, board(name, ['Flat white|3.10', 'Oat cappuccino|3.40', 'Matcha latte|3.80', 'Banana bread|2.90', 'Avocado toast|6.50'], '#1f2421', '#eef2ec', '#cfe3c8'), -0.4, 2.35, -hd + 0.2, 1.5);
  c.staff.push([{ x: -1.0, z: cz - 0.8, dur: 14, face: 0, pose: 'work' }, { x: -0.6, z: cz - 0.85, dur: 6, face: Math.PI, pose: 'reach', look: [-0.6, 1.8, -hd + 0.3] }, { x: L / 2 - 1.2, z: cz - 0.8, dur: 8, face: 0, pose: 'work' }]);
  // Tische mit Stühlen, Pendelleuchten
  const tables: [number, number][] = [];
  for (const z of [cz + 2.3, cz + 4.4, cz + 6.5]) for (let x = -hw + 2.2; x <= hw - 2.2 + 0.01; x += Math.max(2.6, (W - 4.4) / Math.max(1, Math.round((W - 4.4) / 3)))) {
    if (z > hd - 1.3 || (Math.abs(x) < 2.4 && z > hd - 3)) continue; // Weg zur Tür frei
    tables.push([x, z]);
  }
  for (const [x, z] of tables) {
    if (c.spots.some((s) => Math.hypot(s.x - x, s.z - z) < 2.2)) continue;
    roundTable(k, x, z, 0.38, 0xd9b48a);
    cup(k, x - 0.12, z + 0.05); if (k.rnd() < 0.6) cup(k, x + 0.14, z - 0.06);
    chair(k, x - 0.78, z, Math.PI / 2, 0x2f3b35); k.seat(x - 0.74, z, Math.PI / 2);
    chair(k, x + 0.78, z, -Math.PI / 2, 0x2f3b35); k.seat(x + 0.74, z, -Math.PI / 2);
    pendant(k, x, z, H, 0.9, 0x2f3b35);
  }
  plant(k, -hw + 1.0, cz + 0.2, 1.3); plant(k, hw - 1.0, cz + 0.2, 1.3);
}

function trattoria(k: Kit, c: Ctx) {
  const { hw, hd, H } = c;
  // Pizzaofen hinten links: Kuppel auf gefliestem Sockel, glühender Mund, Abzug
  k.at(-hw + 2.4, -hd + 1.3, 0, () => {
    k.add('gloss', box(2.2, 1.0, 1.7, 0, 0, 0), 0xf2ede4, 0.01);
    k.add('paint', new THREE.SphereGeometry(1.0, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.8, 0.8).translate(0, 1.0, 0), 0xb5562e, 0.04);
    k.add('dark', box(0.62, 0.42, 0.1, 0, 1.0, 0.78));
    k.add('fire', box(0.5, 0.3, 0.02, 0, 1.03, 0.83));
    k.add('metal', cyl(0.16, H - 1.8, 0, 1.8, -0.1, 12));
    k.solid(0, 0, 2.3, 1.8);
  });
  // Pass/Küchentheke hinten rechts mit Zutaten, Weinregal an der Wand
  k.at(1.6, -hd + 1.9, 0, () => {
    k.add('gloss', box(4.2, 1.0, 0.8, 0, 0, 0), 0xf2ede4, 0.01);
    k.add('metal', box(4.3, 0.04, 0.85, 0, 1.0, 0));
    for (let i = 0; i < 7; i++) { const x = -1.8 + i * 0.6; k.add('metal', cyl(0.14, 0.08, x, 1.04, -0.15, 14)); k.add('paint', cyl(0.12, 0.06, x, 1.06, -0.15, 14), pick([0xd62828, 0xf1faee, 0x6a994e, 0xffd166, 0x9c6644], k.rnd), 0.05); }
    k.add('paint', cyl(0.2, 0.02, 0.9, 1.04, 0.2, 20), 0xe9c46a, 0.04);
    k.add('paint', cyl(0.17, 0.02, 0.9, 1.06, 0.2, 20), 0xd62828, 0.05);
    k.solid(0, 0, 4.3, 0.9);
  });
  k.at(1.6, -hd + 0.3, 0, () => {
    k.add('paint', box(4.2, 2.3, 0.4, 0, 0.0, 0), 0x6b4226, 0.04);
    for (let r = 0; r < 5; r++) for (let i = 0; i < 16; i++) k.add('gloss', new THREE.CylinderGeometry(0.035, 0.035, 0.3, 8).rotateX(Math.PI / 2).translate(-1.95 + i * 0.26, 1.25 + r * 0.22, 0.1), pick([0x3a0f12, 0x1b3a1f, 0x5c1a1b, 0x2b2b20], k.rnd), 0.05);
  });
  hangBoard(k, board('Trattoria Sole', ['Margherita|11', 'Diavola|13', 'Tagliatelle al ragù|15', 'Tiramisù|7', 'House red, glass|6'], '#2a1d17', '#f6e7d4', '#e6a07a'), -hw + 2.4, 2.55, -hd + 0.2, 1.6);
  c.staff.push([{ x: -hw + 2.4, z: -hd + 2.55, dur: 12, face: Math.PI, pose: 'work' }, { x: 0.8, z: -hd + 2.75, dur: 9, face: Math.PI, pose: 'work' }]);
  // Tische mit weißen Decken, Kerzen
  const spots = c.spots;
  for (const z of [-0.2, 2.1]) for (const x of [-3.6, -0.8, 2.0]) {
    if (spots.some((s) => Math.hypot(s.x - x, s.z - z) < 2.0)) continue;
    for (const [lx, lz] of [[-0.36, -0.36], [0.36, -0.36], [-0.36, 0.36], [0.36, 0.36]] as const) k.add('paint', box(0.05, 0.72, 0.05, x + lx, 0, z + lz), 0x6b4226, 0.03);
    k.add('paint', box(1.0, 0.025, 1.0, x, 0.72, z), 0xfbfaf6, 0.01);
    for (const [w2, d2, ox, oz] of [[1.0, 0.01, 0, 0.5], [1.0, 0.01, 0, -0.5], [0.01, 1.0, 0.5, 0], [0.01, 1.0, -0.5, 0]] as const) k.add('paint', box(w2, 0.24, d2, x + ox, 0.505, z + oz), 0xf6f3ec, 0.01);
    k.add('warm', cyl(0.02, 0.08, x, 0.75, z, 8));
    k.add('gloss', cyl(0.035, 0.02, x, 0.745, z, 10), 0xd9dde2, 0.02);
    for (const sx of [-1, 1]) {
      k.add('gloss', cyl(0.15, 0.012, x + sx * 0.27, 0.745, z, 20), 0xffffff, 0.01);
      if (k.rnd() < 0.75) { k.add('paint', cyl(0.13, 0.012, x + sx * 0.27, 0.757, z, 20), 0xe9c46a, 0.05); k.add('paint', cyl(0.11, 0.006, x + sx * 0.27, 0.769, z, 20), 0xc1272d, 0.05); for (let i = 0; i < 5; i++) k.add('paint', ball(0.012, x + sx * 0.27 + (k.rnd() - 0.5) * 0.14, 0.776, z + (k.rnd() - 0.5) * 0.14, 0.5), pick([0x2d6a4f, 0xfefae0], k.rnd), 0.05); }
      k.add('metal', box(0.012, 0.006, 0.18, x + sx * 0.45, 0.745, z));
      k.add('metal', box(0.012, 0.006, 0.18, x + sx * 0.09, 0.745, z));
      k.add('clear', cyl(0.035, 0.12, x + sx * 0.2, 0.745, z - sx * 0.25, 10));
      k.add('paint', cyl(0.03, 0.05, x + sx * 0.2, 0.75, z - sx * 0.25, 10), 0x5c1a1b, 0.05);
    }
    chair(k, x - 0.75, z, Math.PI / 2, 0x8b5a2b); k.seat(x - 0.71, z, Math.PI / 2);
    chair(k, x + 0.75, z, -Math.PI / 2, 0x8b5a2b); k.seat(x + 0.71, z, -Math.PI / 2);
    k.solid(x, z, 0.95, 0.95);
    pendant(k, x, z, H, 1.0, 0xc9a26b);
  }
  // Kellner: Pass → Tische → Pass
  c.staff.push([{ x: 1.0, z: -hd + 2.85, dur: 5, face: Math.PI, pose: 'work' }, { x: 0.6, z: -1.3, dur: 0 }, { x: 0.6, z: 0.95, dur: 4, face: -Math.PI / 2 }, { x: -2.2, z: 0.95, dur: 4, face: -Math.PI / 2 }, { x: 0.6, z: 0.95, dur: 0 }, { x: 0.6, z: -1.3, dur: 0 }]);
  plant(k, hw - 0.9, hd - 1.0, 1.3); plant(k, -hw + 0.9, hd - 1.0, 1.3);
}

/** Tisch + Stühle für ein Sitz-Szenario (Aufstellung wie director.ts arrange für 2 Personen) */
function scenarioTable(k: Kit, x: number, z: number, face: number) {
  const fx = Math.sin(face), fz = Math.cos(face);
  roundTable(k, x + fx * 0.72, z + fz * 0.72, 0.42, 0xd9b48a);
  cup(k, x + fx * 0.72 + 0.1, z + fz * 0.72);
  for (const side of [-1, 1]) {
    const px = x + Math.cos(face) * 0.62 * side, pz = z - Math.sin(face) * 0.62 * side;
    chair(k, px - fx * 0.04, pz - fz * 0.04, face - side * 1.1, 0x2f3b35);
  }
}

// ───────────────────────── Aufbau ─────────────────────────
const SCHEME: Record<RoomKind, { floor: number; wall: number; accent: number; lights: 'strip' | 'down' }> = {
  grocery: { floor: 0x8e877c, wall: 0xf1efe9, accent: 0x7fae8a, lights: 'strip' },
  florist: { floor: 0x9d9486, wall: 0xe8efe6, accent: 0x9cb89a, lights: 'down' },
  bakery: { floor: 0xb98a5e, wall: 0xf3eadc, accent: 0xc9744a, lights: 'down' },
  hardware: { floor: 0x858077, wall: 0xe7e5e0, accent: 0x3d5a80, lights: 'strip' },
  cafe: { floor: 0xa87650, wall: 0xe6ece4, accent: 0x2f4a3d, lights: 'down' },
  trattoria: { floor: 0x9a6a46, wall: 0xf0dfc8, accent: 0xb5562e, lights: 'down' },
};

export interface Interiors {
  group: THREE.Group;
  rooms: Room[];
  floorAt(x: number, z: number): number | null;
  update(cam: THREE.Vector3, dt: number): void;
}

export function createInteriors(): Interiors {
  const group = new THREE.Group(); group.name = 'interiors';
  const mats = materials();
  const all = new Map<string, THREE.BufferGeometry[]>();
  const rooms: Room[] = [];
  const doorGeo = new THREE.BoxGeometry(1.12, 2.42, 0.03);
  const frameGeo = new THREE.BoxGeometry(1.12, 0.05, 0.05);
  for (const b of BUILDINGS) {
    if (!b.open) continue;
    const kind = b.open;
    const sc = SCHEME[kind];
    const k = new Kit(rng(seedOf(b.id) + 17));
    const W = b.w - 1.8, D = b.d - 1.8, R = Math.max(0.3, Math.min(b.w, b.d) * 0.3 - 0.9), hw = W / 2, hd = D / 2;
    // Boden eben auf der höchsten Stelle der Grundfläche, Decke = Unterkante der ersten Geschossplatte (buildings.ts)
    let y = -Infinity;
    for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) y = Math.max(y, ground(b.x + u * hw * Math.cos(b.rot) + v * hd * Math.sin(b.rot), b.z - u * hw * Math.sin(b.rot) + v * hd * Math.cos(b.rot)));
    y += 0.04;
    const by = ground(b.x, b.z) - 0.05;
    const H = by + 3.8 - 0.6 - y;
    const toLocal = (wx: number, wz: number) => { const dx = wx - b.x, dz = wz - b.z, c = Math.cos(b.rot), s = Math.sin(b.rot); return { x: dx * c - dz * s, z: dx * s + dz * c }; };
    const spots = Object.entries(SPOTS).filter(([id]) => USED_SPOTS.has(id)).map(([id, s]) => ({ id, ...toLocal(s.x, s.z), face: s.face - b.rot })).filter((s) => Math.abs(s.x) < hw && Math.abs(s.z) < hd);
    const ctx: Ctx = { W, D, R, H, hw, hd, spots, staff: [] };

    // Hülle: Boden, Decke, Wände (vorn und vordere Seiten Glas, hinten Wand), Tür vorn in der Mitte
    k.add('paint', slab(W + 0.2, D + 0.2, 0.4, R + 0.1, -0.4, 0), sc.floor, 0.02);
    k.add('paint', slab(W, D, 0.05, R, H - 0.05, 0), 0xf6f3ec, 0.01);
    {
      const T = kind === 'cafe' || kind === 'trattoria' || kind === 'bakery' ? [0.18, 1.2] : [0.6, 0.6]; // Dielen bzw. Fliesen
      const base = new THREE.Color(sc.floor);
      for (let x = -hw + T[0]! / 2; x < hw; x += T[0]!) for (let z = -hd + T[1]! / 2; z < hd; z += T[1]!) {
        const zz = kind === 'cafe' || kind === 'trattoria' || kind === 'bakery' ? z + ((Math.round((x + hw) / T[0]!) % 3) * T[1]!) / 3 : z;
        const ex = Math.max(0, Math.abs(x) - (hw - R)), ez = Math.max(0, Math.abs(zz) - (hd - R));
        if (Math.hypot(ex, ez) > R - 0.35 || Math.abs(zz) > hd - 0.2) continue;
        const c = base.clone().offsetHSL(0, 0, (k.rnd() - 0.5) * 0.06);
        k.add('paint', box(T[0]! - 0.012, 0.012, T[1]! - 0.012, x, 0, zz), c.getHex(), 0.01);
      }
    }
    const DOOR = 1.15;
    const segs: { a: [number, number]; b: [number, number]; glass: boolean }[] = [];
    const run = (ax: number, az: number, bx: number, bz: number, glass: boolean) => {
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 1.8));
      for (let i = 0; i < n; i++) segs.push({ a: [ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n], b: [ax + ((bx - ax) * (i + 1)) / n, az + ((bz - az) * (i + 1)) / n], glass });
    };
    const split = hd - R - (D - 2 * R) * 0.55;
    run(-hw + R, hd, -DOOR, hd, true); run(DOOR, hd, hw - R, hd, true);
    run(hw - R, -hd, -hw + R, -hd, false);
    for (const sx of [-1, 1]) { run(sx * hw, -hd + R, sx * hw, split, false); run(sx * hw, split, sx * hw, hd - R, true); }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const cx = sx * (hw - R), cz = sz * (hd - R);
      for (let i = 0; i < 4; i++) {
        const a0 = (i / 4) * Math.PI / 2, a1 = ((i + 1) / 4) * Math.PI / 2;
        segs.push({ a: [cx + sx * R * Math.cos(a0), cz + sz * R * Math.sin(a0)], b: [cx + sx * R * Math.cos(a1), cz + sz * R * Math.sin(a1)], glass: sz > 0 });
      }
    }
    for (const s of segs) {
      const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], len = Math.hypot(dx, dz);
      k.at((s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2, -Math.atan2(dz, dx), () => {
        if (s.glass) {
          k.add('clear', box(len, H - 0.1, 0.03, 0, 0.05, 0));
          k.add('dark', box(len + 0.02, 0.07, 0.09, 0, 0, 0));
          k.add('dark', box(0.05, H, 0.09, -len / 2, 0, 0));
        } else {
          k.add('paint', box(len + 0.06, H + 0.4, 0.18, 0, -0.4, 0), sc.wall, 0.01);
          k.add('paint', box(len + 0.06, 1.15, 0.2, 0, 0, 0), sc.accent, 0.015);
          k.add('paint', box(len + 0.06, 0.04, 0.22, 0, 1.15, 0), 0xc08a5a, 0.02);
          // Bilder (Cafés, Restaurant, Bäckerei, Blumen) bzw. Plakate (Supermarkt, Baumarkt) an geraden Seitenwänden
          const side = Math.abs(s.a[0] - s.b[0]) < 0.01 && Math.abs(Math.abs(s.a[0]) - hw) < 0.01;
          if (side && len > 1.0 && k.rnd() < 0.8) {
            const th = -Math.atan2(dz, dx), mx = (s.a[0] + s.b[0]) / 2, mz = (s.a[1] + s.b[1]) / 2;
            const inward = Math.sin(th) * -mx + Math.cos(th) * -mz > 0 ? 1 : -1;
            const shops = kind === 'grocery' || kind === 'hardware';
            const w = shops ? 0.62 : 0.9, h = shops ? 0.9 : 0.66, y0 = shops ? 1.45 : 1.55;
            k.add('paint', box(w + 0.08, h + 0.08, 0.03, 0, y0 - 0.04, inward * 0.105), shops ? 0xffffff : 0x2a2420, 0.02);
            k.pack(box(w, h, 0.01, 0, y0, inward * 0.125), k.cell(shops ? CELLS.poster : CELLS.art));
          }
        }
        k.solid(0, 0, len + 0.04, s.glass ? 0.14 : 0.24);
      });
    }
    k.add('paint', box(DOOR * 2 + 0.1, H - 2.45, 0.18, 0, 2.45, hd), 0xf2f1ee, 0.01);
    for (const sx of [-1, 1]) k.add('dark', box(0.06, H, 0.12, sx * DOOR, 0, hd));
    // Licht an der Decke
    if (sc.lights === 'strip') {
      for (let z = -hd + 1.5; z < hd - 0.8; z += 2.2) k.add('warm', box(W - 2 * R - 0.6, 0.03, 0.1, 0, H - 0.08, z));
    } else {
      for (let x = -hw + 1.2; x <= hw - 1.2; x += 1.9) for (let z = -hd + 1.2; z <= hd - 1.2; z += 1.9) {
        const ex = Math.max(0, Math.abs(x) - (hw - R)), ez = Math.max(0, Math.abs(z) - (hd - R));
        if (Math.hypot(ex, ez) > R - 0.6) continue;
        k.add('warm', cyl(0.09, 0.02, x, H - 0.07, z, 12));
      }
    }
    // Einrichtung
    switch (kind) {
      case 'grocery': grocery(k, ctx); break;
      case 'florist': florist(k, ctx); break;
      case 'bakery': bakery(k, ctx); break;
      case 'hardware': hardware(k, ctx); break;
      case 'cafe': cafe(k, ctx, b.sign ?? 'Café'); break;
      case 'trattoria': trattoria(k, ctx); break;
    }
    for (const s of spots) if (SEAT_SPOTS.includes(s.id)) scenarioTable(k, s.x, s.z, s.face);

    // in die Welt setzen
    const m = new THREE.Matrix4().compose(new THREE.Vector3(b.x, y, b.z), new THREE.Quaternion().setFromAxisAngle(Y, b.rot), ONE);
    const cell = `${Math.floor(b.x / 200)},${Math.floor(b.z / 200)}`;
    for (const [part, list] of k.geo) for (const g of list) {
      g.applyMatrix4(m);
      const id = `${part}|${cell}`;
      let l = all.get(id); if (!l) all.set(id, (l = []));
      l.push(g);
    }
    for (const e of k.extra) { e.applyMatrix4(m); group.add(e); }
    const W3 = (v: THREE.Vector3) => v.clone().applyMatrix4(m);
    const wf = (f: number) => f + b.rot;
    const solids: Solid[] = k.solids.map((s) => { const p = W3(new THREE.Vector3(s.x, 0, s.z)); return { x: p.x, z: p.z, rot: s.rot + b.rot, w: s.w, d: s.d }; });
    const live = Object.entries(SPOTS).filter(([id]) => USED_SPOTS.has(id)).map(([, sp]) => sp);
    const nearSpot = (p: THREE.Vector3, r = 2.3) => live.some((s) => Math.hypot(s.x - p.x, s.z - p.z) < r);
    const segNear = (a: THREE.Vector3, b2: THREE.Vector3) => live.some((s) => {
      const dx = b2.x - a.x, dz = b2.z - a.z, t = Math.max(0, Math.min(1, ((s.x - a.x) * dx + (s.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
      return Math.hypot(a.x + dx * t - s.x, a.z + dz * t - s.z) < 1.2;
    });
    const browse: Mark[] = k.browse.map((mk) => ({ p: W3(mk.p), face: wf(mk.face), look: W3(mk.look), via: W3(mk.via), pose: mk.pose })).filter((mk) => !nearSpot(mk.p) && !segNear(mk.via!, mk.p));
    const seats: Mark[] = k.seats.map((s) => ({ p: W3(s.p), face: wf(s.face) })).filter((s) => !nearSpot(s.p));
    // Personal: wo ein Szenario-Platz hinter der Theke liegt, übernimmt die Szenario-Figur (kein zweites Personal dort)
    const staff: StaffStep[][] = ctx.staff
      .map((list) => list.map((c) => ({ p: W3(new THREE.Vector3(c.x, 0, c.z)), dur: c.dur, face: c.face === undefined ? undefined : wf(c.face), pose: c.pose, look: c.look ? W3(new THREE.Vector3(c.look[0], c.look[1], c.look[2])) : undefined })))
      .filter((list) => !list.some((st) => st.dur > 0 && nearSpot(st.p, 0.9)));
    // Schiebetür (zwei Glasflügel, öffnen sich, wenn man näher kommt)
    const doors: Room['doors'] = [];
    {
      const mk = () => {
        const g = new THREE.Group();
        const pane = new THREE.Mesh(doorGeo, mats.clear); pane.position.y = 1.21; g.add(pane);
        for (const yy of [0.025, 2.4]) { const f = new THREE.Mesh(frameGeo, mats.dark); f.position.y = yy; g.add(f); }
        return g;
      };
      const holder = new THREE.Group(); holder.matrixAutoUpdate = false; holder.matrix.copy(m); group.add(holder);
      const l = mk(), r = mk();
      l.position.set(-DOOR / 2, 0, hd - 0.06); r.position.set(DOOR / 2, 0, hd - 0.06);
      holder.add(l, r);
      doors.push({ l, r, at: W3(new THREE.Vector3(0, 0, hd)), open: 0 });
    }
    rooms.push({ id: b.id, kind, b, W, D, R, H, y, solids, browse, seats, staff, entry: W3(new THREE.Vector3(0, 0, hd - 1.4)), doors, light: W3(new THREE.Vector3(0, H - 0.1, -0.5)) });
  }
  for (const [id, list] of all) {
    const part = id.split('|')[0] as IP;
    const merged = mergeGeometries(list, false);
    if (!merged) { console.warn('Innenraum', id); continue; }
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, mats[part]);
    mesh.name = `interior-${id}`;
    mesh.castShadow = part !== 'clear' && part !== 'warm' && part !== 'cool' && part !== 'fire';
    mesh.receiveShadow = part !== 'warm' && part !== 'cool' && part !== 'fire';
    if (part === 'clear') mesh.renderOrder = 2;
    group.add(mesh);
  }
  // zwei warme Lampen wandern mit in die nächsten Läden (feste Zahl: keine Shader-Neuübersetzung)
  const lamps = [0, 1].map(() => {
    const l = new THREE.SpotLight(0xffd2a0, 0, 16, 1.25, 1, 1.6); // breiter Kegel nach unten: Decke bleibt ohne Hitzefleck
    group.add(l, l.target); return l;
  });
  const tmp = new THREE.Vector3();
  return {
    group, rooms,
    floorAt(x, z) {
      for (const r of rooms) {
        const dx = x - r.b.x, dz = z - r.b.z;
        if (Math.abs(dx) > 20 || Math.abs(dz) > 20) continue;
        const c = Math.cos(r.b.rot), s = Math.sin(r.b.rot);
        const lx = dx * c - dz * s, lz = dx * s + dz * c;
        if (Math.abs(lx) < r.W / 2 + 0.1 && lz > -r.D / 2 - 0.1 && lz < r.D / 2 + 0.35) return r.y;
      }
      return null;
    },
    update(cam, dt) {
      const near = [...rooms].sort((a, b) => a.light.distanceToSquared(cam) - b.light.distanceToSquared(cam));
      lamps.forEach((l, i) => { const r = near[i]; if (r) { l.position.copy(r.light); l.target.position.set(r.light.x, r.y, r.light.z); l.target.updateMatrixWorld(); } l.intensity = r && r.light.distanceTo(cam) < 60 ? 18 : 0; });
      for (const r of rooms) for (const d of r.doors) {
        tmp.set(cam.x, d.at.y, cam.z);
        const want = Math.hypot(cam.x - d.at.x, cam.z - d.at.z) < 3.2 ? 1 : 0;
        d.open += (want - d.open) * Math.min(1, dt * 4);
        const o = d.open * 1.02;
        d.l.position.x = -1.15 / 2 - o; d.r.position.x = 1.15 / 2 + o;
      }
    },
  };
}
