// Plätze beleben: Baum-Inseln (Beet mit Blumen und runder Sitzbank), Café-Tische mit Sonnenschirmen, Pflanzkübel mit Bank,
// kleine Marktstände, Liegestühle. Wege, Hauseingänge, Brunnen und Szenario-Orte bleiben frei.
// Oberer Teil reine Daten (trees.ts setzt die Bäume, flowers.ts die Blumen, world.ts die Gäste), unten die Geometrie.
import * as THREE from 'three';
import { PLAZAS, PATHS, BUILDINGS, SPOTS, STARTS, rotX, rotZ, distToPolyline } from './layout';
import { ground } from './terrain';
import { slab } from './arch';
import { furnitureMaterials, newKit, merged, cyl, bx, type Kit, type Mat } from './streets';

export type PlazaKind = 'island' | 'cafe' | 'planter' | 'stall' | 'lounge';
export interface PlazaItem { kind: PlazaKind; x: number; z: number; rot: number; seed: number; }
/** Brunnen an der Skyport Plaza (gleich wie FOUNTAIN in buildings.ts; hier doppelt, um Import-Kreise zu vermeiden) */
const FOUNTAIN_AT = { x: 103, z: -3, r: 5 };
export const ISLAND_R = 2.1;

export const PLAZA_ITEMS: PlazaItem[] = (() => {
  const out: PlazaItem[] = [];
  let seed = 515;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const order: PlazaKind[] = ['island', 'cafe', 'island', 'planter', 'stall', 'island', 'lounge', 'cafe', 'island', 'planter'];
  let k = 0;
  // Market Square liegt in der Market Street (dort ist schon viel): nur die drei großen Plätze
  for (const pl of PLAZAS.filter((p) => !(p.x === -10 && p.z === -40))) {
    const step = 8;
    for (let gz = pl.z - pl.rz; gz <= pl.z + pl.rz; gz += step) for (let gx = pl.x - pl.rx; gx <= pl.x + pl.rx; gx += step) {
      const x = gx + (r() - 0.5) * 3.5, z = gz + (r() - 0.5) * 3.5;
      if (Math.hypot((x - pl.x) / (pl.rx - 3), (z - pl.z) / (pl.rz - 3)) > 1) continue;
      if (Math.hypot(x - FOUNTAIN_AT.x, z - FOUNTAIN_AT.z) < FOUNTAIN_AT.r + 6) continue;
      if (Object.values(SPOTS).some((sp) => Math.hypot(sp.x - x, sp.z - z) < 4.5)) continue;
      if (Object.values(STARTS).some((sp) => Math.hypot(sp.x - x, sp.z - z) < 10)) continue;
      // Gehwege über den Platz und Straßen frei lassen
      if (PATHS.some((p) => (p.kind === 'path' || p.kind === 'street') && distToPolyline(x, z, p.pts) < p.w / 2 + 1.8)) continue;
      // vor Gebäuden Platz lassen (Eingänge, Fassaden)
      if (BUILDINGS.some((b) => { const lx = rotX(x - b.x, z - b.z, -b.rot), lz = rotZ(x - b.x, z - b.z, -b.rot); return Math.abs(lx) < b.w / 2 + 3.5 && Math.abs(lz) < b.d / 2 + 3.5; })) continue;
      if (out.some((o) => Math.hypot(o.x - x, o.z - z) < 6.8)) continue;
      out.push({ kind: order[k++ % order.length]!, x, z, rot: r() * Math.PI * 2, seed: Math.floor(r() * 1e6) });
    }
  }
  return out;
})();

/** Sitzplätze für Gäste (Café-Stühle, Rand der Baum-Inseln, Bank am Pflanzkübel): Lage und Blickrichtung */
export function plazaSeats(): { x: number; z: number; face: number; y: number }[] {
  const out: { x: number; z: number; face: number; y: number }[] = [];
  for (const it of PLAZA_ITEMS) {
    if (it.kind === 'cafe') for (const t of cafeTables(it)) for (const ch of t.chairs.slice(0, 2)) out.push({ x: ch.x, z: ch.z, face: ch.face, y: 0 });
    if (it.kind === 'island') { const a = it.rot; out.push({ x: it.x + Math.sin(a) * (ISLAND_R + 0.35), z: it.z + Math.cos(a) * (ISLAND_R + 0.35), face: a, y: 0 }); }
  }
  return out;
}

function cafeTables(it: PlazaItem) {
  const tables: { x: number; z: number; chairs: { x: number; z: number; face: number }[] }[] = [];
  for (let i = 0; i < 3; i++) {
    const a = it.rot + (i / 3) * Math.PI * 2;
    const x = it.x + Math.cos(a) * 2.2, z = it.z + Math.sin(a) * 2.2;
    const chairs = [0, 1, 2].map((c) => { const b = a + c * 2.1 + 0.4; return { x: x + Math.sin(b) * 0.78, z: z + Math.cos(b) * 0.78, face: b + Math.PI }; });
    tables.push({ x, z, chairs });
  }
  return tables;
}

export interface Plazas { group: THREE.Group; colliders: { x: number; z: number; r: number }[]; }

export function createPlazas(): Plazas {
  const group = new THREE.Group();
  group.name = 'plazas';
  const mats = { ...furnitureMaterials() } as Record<Mat, THREE.Material>;
  const extra = {
    soil: new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 1 }),
    canvas: new THREE.MeshStandardMaterial({ color: 0xf2e6cf, roughness: 0.8, side: THREE.DoubleSide }),
    teal: new THREE.MeshStandardMaterial({ color: 0x2f8f8a, roughness: 0.6, side: THREE.DoubleSide }),
    fruit: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }),
  };
  const kit = newKit();
  const ek: Record<keyof typeof extra, THREE.BufferGeometry[]> = { soil: [], canvas: [], teal: [], fruit: [] };
  const colliders: { x: number; z: number; r: number }[] = [];
  const at = (x: number, z: number, rot: number, dy = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, ground(x, z) + dy, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot), new THREE.Vector3(1, 1, 1));
  const put = (m: Mat, g: THREE.BufferGeometry, mt: THREE.Matrix4) => (kit as Kit)[m].push(g.applyMatrix4(mt));
  const putE = (m: keyof typeof extra, g: THREE.BufferGeometry, mt: THREE.Matrix4) => ek[m].push(g.applyMatrix4(mt));
  const colored = (g: THREE.BufferGeometry, hex: number) => { const c = new THREE.Color(hex); const n = g.attributes.position!.count; const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  for (const it of PLAZA_ITEMS) {
    const m = at(it.x, it.z, it.rot);
    if (it.kind === 'island') {
      // erhöhtes rundes Beet: weißer Sitzrand, Erde, Baum (trees.ts) und Blumen (flowers.ts)
      put('white', new THREE.CylinderGeometry(ISLAND_R, ISLAND_R + 0.05, 0.45, 40, 1, true).translate(0, 0.225, 0), m.clone());
      put('white', new THREE.TorusGeometry(ISLAND_R + 0.08, 0.2, 6, 40).rotateX(Math.PI / 2).scale(1, 0.4, 1).translate(0, 0.45, 0), m.clone());
      put('wood', new THREE.TorusGeometry(ISLAND_R + 0.3, 0.17, 4, 40).rotateX(Math.PI / 2).scale(1, 0.25, 1).translate(0, 0.47, 0), m.clone());
      put('cool', new THREE.TorusGeometry(ISLAND_R + 0.06, 0.02, 4, 40).rotateX(Math.PI / 2).translate(0, 0.05, 0), m.clone());
      putE('soil', new THREE.CircleGeometry(ISLAND_R - 0.02, 32).rotateX(-Math.PI / 2).translate(0, 0.42, 0), m.clone());
      colliders.push({ x: it.x, z: it.z, r: ISLAND_R + 0.2 });
    } else if (it.kind === 'cafe') {
      for (const t of cafeTables(it)) {
        const tm = at(t.x, t.z, 0);
        put('white', cyl(0.42, 0.42, 0.04, 24).translate(0, 0.74, 0), tm.clone());
        put('metal', cyl(0.03, 0.03, 0.72, 8).translate(0, 0.37, 0), tm.clone());
        put('metal', cyl(0.24, 0.26, 0.03, 16).translate(0, 0.015, 0), tm.clone());
        // Sonnenschirm
        put('metal', cyl(0.025, 0.025, 2.4, 8).translate(0, 1.2, 0), tm.clone());
        putE(it.seed % 2 ? 'canvas' : 'teal', new THREE.ConeGeometry(1.35, 0.45, 8, 1, true).translate(0, 2.35, 0), tm.clone());
        // Tasse und Teller
        put('white', cyl(0.04, 0.035, 0.08, 10).translate(0.12, 0.8, 0.05), tm.clone());
        for (const ch of t.chairs) {
          const cm = at(ch.x, ch.z, ch.face);
          put('wood', bx(0.44, 0.04, 0.42).translate(0, 0.46, 0), cm.clone());
          put('wood', bx(0.44, 0.42, 0.04).translate(0, 0.7, -0.2), cm.clone());
          for (const [lx, lz] of [[-0.19, -0.18], [0.19, -0.18], [-0.19, 0.18], [0.19, 0.18]]) put('metal', cyl(0.015, 0.015, 0.46, 6).translate(lx!, 0.23, lz!), cm.clone());
        }
        colliders.push({ x: t.x, z: t.z, r: 1.0 });
      }
    } else if (it.kind === 'planter') {
      // Pflanzkübel 4,4 × 1,3 m mit Holzbank an der Längsseite
      put('white', slab(4.4, 1.3, 0.6, 0.2, 0, 0.05), m.clone());
      putE('soil', new THREE.PlaneGeometry(4.2, 1.1).rotateX(-Math.PI / 2).translate(0, 0.58, 0), m.clone());
      put('wood', slab(4.0, 0.5, 0.07, 0.1, 0.44, 0.02).translate(0, 0, 0.92), m.clone());
      for (const lx of [-1.6, 0, 1.6]) put('white', bx(0.3, 0.44, 0.4).translate(lx, 0.22, 0.92), m.clone());
      for (const a of [-1.4, 0, 1.4]) colliders.push({ x: it.x + Math.cos(it.rot) * a, z: it.z - Math.sin(it.rot) * a, r: 0.9 });
    } else if (it.kind === 'stall') {
      // Marktstand: Theke, Dach aus Stoff, Kisten mit Obst
      put('wood', slab(2.6, 1.0, 0.95, 0.06, 0, 0.03), m.clone());
      put('white', bx(2.7, 0.05, 1.1).translate(0, 0.97, 0), m.clone());
      for (const lx of [-1.25, 1.25]) for (const lz of [-0.45, 0.45]) put('metal', cyl(0.03, 0.03, 2.3, 8).translate(lx, 1.15, lz), m.clone());
      putE(it.seed % 2 ? 'teal' : 'canvas', new THREE.PlaneGeometry(3.0, 1.6).rotateX(-Math.PI / 2 + 0.25).translate(0, 2.35, 0.1), m.clone());
      const fruits = [0xe0402a, 0xf2b01e, 0x6cae3a, 0xe8743a, 0x8a3a8f, 0xf5d54a];
      for (let i = 0; i < 5; i++) {
        put('wood', bx(0.44, 0.16, 0.34).translate(-1.0 + i * 0.5, 1.07, 0.05), m.clone());
        for (let f = 0; f < 6; f++) putE('fruit', colored(new THREE.IcosahedronGeometry(0.055, 1).translate(-1.15 + i * 0.5 + (f % 3) * 0.1, 1.18, -0.05 + Math.floor(f / 3) * 0.12), fruits[(i + it.seed) % fruits.length]!), m.clone());
      }
      colliders.push({ x: it.x, z: it.z, r: 1.5 });
    } else {
      // Liegestühle mit Kübel
      for (const lx of [-0.8, 0.8]) {
        const lm = m.clone().multiply(new THREE.Matrix4().makeTranslation(lx, 0, 0));
        put('wood', bx(0.6, 0.05, 1.1).translate(0, 0.32, 0.3), lm.clone());
        put('wood', bx(0.6, 0.05, 0.8).applyMatrix4(new THREE.Matrix4().makeRotationX(-0.9)).translate(0, 0.6, -0.42), lm.clone());
        put('metal', bx(0.62, 0.3, 0.04).translate(0, 0.15, 0.8), lm.clone());
        put('metal', bx(0.62, 0.3, 0.04).translate(0, 0.15, -0.2), lm.clone());
      }
      put('white', cyl(0.45, 0.38, 0.7, 20).translate(0, 0.35, -1.4), m.clone());
      putE('soil', new THREE.CircleGeometry(0.42, 16).rotateX(-Math.PI / 2).translate(0, 0.68, -1.4), m.clone());
      colliders.push({ x: it.x, z: it.z, r: 1.4 });
    }
  }
  merged(kit as Kit, mats, group);
  for (const k of Object.keys(ek) as (keyof typeof extra)[]) {
    if (!ek[k].length) continue;
    const geos = ek[k].map((x) => { const y = x.index ? x.toNonIndexed() : x; for (const n of Object.keys(y.attributes)) if (!['position', 'normal', 'uv', ...(k === 'fruit' ? ['color'] : [])].includes(n)) y.deleteAttribute(n); if (!y.attributes.uv) y.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(y.attributes.position!.count * 2), 2)); return y; });
    const mm = (geos.length > 1 ? mergeAll(geos) : geos[0])!;
    const mesh = new THREE.Mesh(mm, extra[k]);
    mesh.castShadow = k !== 'soil'; mesh.receiveShadow = true;
    group.add(mesh);
  }
  return { group, colliders };
}

import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
function mergeAll(g: THREE.BufferGeometry[]) { const m = mergeGeometries(g, false); m?.computeBoundingSphere(); return m; }
