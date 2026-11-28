// Gebäude im Stil „Solarpunk 2126“: abgerundete helle Geschosse, Glasbänder, Holzlamellen, bepflanzte Balkone, Gründächer, Solarflächen.
// Prozedural aus dem Grundriss (layout.ts); je Material zusammengeführt, damit es wenige Draw-Calls bleiben.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BUILDINGS, type Building } from './layout';
import { ground } from './terrain';

type Part = 'shell' | 'glass' | 'wood' | 'green' | 'solar' | 'dark' | 'accent' | 'light';

const MATS = (): Record<Part, THREE.Material> => ({
  shell: new THREE.MeshStandardMaterial({ color: 0xf1ece4, roughness: 0.78, metalness: 0 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0x2f4552, roughness: 0.05, metalness: 0.35, envMapIntensity: 2.2, clearcoat: 1, clearcoatRoughness: 0.03, emissive: 0x0f1a20, emissiveIntensity: 0.5 }),
  wood: new THREE.MeshStandardMaterial({ color: 0xb98557, roughness: 0.62, metalness: 0 }),
  green: new THREE.MeshStandardMaterial({ color: 0x4d7a37, roughness: 0.9, metalness: 0, flatShading: true }),
  solar: new THREE.MeshStandardMaterial({ color: 0x1c2738, roughness: 0.18, metalness: 0.6, envMapIntensity: 1.3 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x2b2f33, roughness: 0.5, metalness: 0.3 }),
  accent: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0, vertexColors: true }),
  light: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff1d6, emissiveIntensity: 1.4, roughness: 0.4 }),
});

function roundedRect(w: number, d: number, r: number): THREE.Shape {
  const s = new THREE.Shape(), x = -w / 2, y = -d / 2;
  r = Math.min(r, w / 2 - 0.01, d / 2 - 0.01);
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + d - r); s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
  s.lineTo(x + r, y + d); s.quadraticCurveTo(x, y + d, x, y + d - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** abgerundete Platte (Geschossdecke, Glasband …), Unterseite auf y */
function slab(w: number, d: number, h: number, r: number, y: number, bevel = 0.08): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(roundedRect(w - bevel * 2, d - bevel * 2, r), { depth: h - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 10 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y + bevel, 0);
  return g;
}

function box(w: number, h: number, d: number, x: number, y: number, z: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y + h / 2, z); return g;
}

/** Busch-Klumpen (für Balkone und Dächer) */
function shrubs(n: number, w: number, d: number, y: number, rnd: () => number, size = 0.55): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const g = new THREE.IcosahedronGeometry(size * (0.6 + rnd() * 0.7), 1);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < p.count; k++) p.setXYZ(k, p.getX(k) * (0.9 + rnd() * 0.25), p.getY(k) * (0.75 + rnd() * 0.2), p.getZ(k) * (0.9 + rnd() * 0.25));
    g.computeVertexNormals();
    g.translate((rnd() - 0.5) * w, y + size * 0.35, (rnd() - 0.5) * d);
    out.push(g);
  }
  return out;
}

function rng(seed: number) { return () => ((seed = (seed * 16807) % 2147483647) / 2147483647); }

/** Geschossbau: Platten + Glasbänder + Balkonpflanzen + Holzlamellen + Gründach */
function storeys(parts: Record<Part, THREE.BufferGeometry[]>, b: Building, floors: number, fh: number, y0: number, rnd: () => number, round: number, taper = 0) {
  for (let f = 0; f < floors; f++) {
    const k = 1 - (taper * f) / Math.max(1, floors);
    const w = b.w * k, d = b.d * k, y = y0 + f * fh;
    parts.shell.push(slab(w + 1.2, d + 1.2, 0.38, round + 0.6, y + fh - 0.38));
    parts.glass.push(slab(w - 0.4, d - 0.4, fh - 0.38, round, y, 0.02));
    // Brüstung mit Pflanzen auf der Balkonkante
    if (f > 0 || b.kind === 'tower') {
      const per = Math.round((w + d) / 2.2);
      for (const g of shrubs(per, w + 0.6, d + 0.6, y + fh, rnd, 0.42)) {
        // nur an den Rand schieben
        const bb = new THREE.Box3().setFromBufferAttribute(g.attributes.position as THREE.BufferAttribute);
        const c = bb.getCenter(new THREE.Vector3());
        const ex = (w + 0.6) / 2, ez = (d + 0.6) / 2;
        const sx = Math.abs(c.x) / ex > Math.abs(c.z) / ez ? Math.sign(c.x) * ex - c.x : 0;
        const sz = sx === 0 ? Math.sign(c.z) * ez - c.z : 0;
        g.translate(sx, 0, sz);
        parts.green.push(g);
      }
    }
    // Holzlamellen vor dem Glas, je zweites Geschoss
    if (f % 2 === 1) {
      const n = Math.floor(w / 1.1);
      for (let i = 0; i < n; i++) {
        const x = -w / 2 + 0.6 + (i * (w - 1.2)) / Math.max(1, n - 1);
        parts.wood.push(box(0.12, fh - 0.4, 0.35, x, y, d / 2 + 0.05));
        parts.wood.push(box(0.12, fh - 0.4, 0.35, x, y, -d / 2 - 0.05));
      }
    }
  }
}

function roofGarden(parts: Record<Part, THREE.BufferGeometry[]>, w: number, d: number, y: number, rnd: () => number, round: number) {
  parts.green.push(slab(w - 0.2, d - 0.2, 0.3, round, y));
  parts.green.push(...shrubs(Math.round((w * d) / 12), w - 2.5, d - 2.5, y + 0.3, rnd, 0.7));
  // Solarfelder
  const n = Math.max(1, Math.floor(w / 5));
  for (let i = 0; i < n; i++) {
    const g = box(3.2, 0.08, 2, -w / 2 + 2.5 + i * ((w - 5) / Math.max(1, n - 1) || 0), y + 0.9, d * 0.18);
    g.rotateX(0); parts.solar.push(g);
  }
}

function signTexture(text: string, color: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = color; g.beginPath(); g.roundRect(8, 8, 1008, 240, 120); g.fill();
  g.fillStyle = '#1d1d22';
  g.font = '600 120px Geist, ui-sans-serif, system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 512, 136, 900);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

function shopFront(parts: Record<Part, THREE.BufferGeometry[]>, b: Building, h: number) {
  // Glasfront und Vordach zur Straße (+z lokal)
  parts.shell.push(slab(b.w + 0.6, b.d + 0.6, 0.4, 1.2, h));
  parts.glass.push(slab(b.w - 0.6, b.d - 0.6, h, 1, 0, 0.02));
  parts.wood.push(box(b.w * 0.9, 0.15, 2.4, 0, h - 0.6, b.d / 2 + 1.2)); // Vordach
  for (const x of [-b.w / 2 + 0.4, b.w / 2 - 0.4]) parts.wood.push(box(0.35, h, 0.35, x, 0, b.d / 2));
  // Pflanzkübel vor dem Laden
  for (let i = 0; i < 3; i++) {
    const x = -b.w / 2 + 1.5 + i * ((b.w - 3) / 2);
    parts.wood.push(box(1.4, 0.6, 0.8, x, 0, b.d / 2 + 2.8));
  }
}

function buildOne(b: Building): { parts: Record<Part, THREE.BufferGeometry[]>; sign?: { tex: THREE.Texture; w: number; h: number; y: number; z: number } } {
  const parts: Record<Part, THREE.BufferGeometry[]> = { shell: [], glass: [], wood: [], green: [], solar: [], dark: [], accent: [], light: [] };
  const rnd = rng(b.id.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 2147483647);
  const fh = 3.6;
  let signY = 0;
  switch (b.kind) {
    case 'tower': {
      const floors = Math.round(b.h / fh);
      storeys(parts, b, floors, fh, 0, rnd, Math.min(b.w, b.d) * 0.28, 0.15);
      const k = 1 - 0.15 * (floors - 1) / floors;
      roofGarden(parts, b.w * k, b.d * k, floors * fh, rnd, Math.min(b.w, b.d) * 0.26);
      // Kletterpflanzen-Stränge an einer Ecke
      for (let i = 0; i < 6; i++) parts.green.push(...shrubs(Math.round(floors * 1.5), 1.2, 1.2, i * 0.1, rnd, 0.5).map((g) => g.translate(b.w / 2 - 0.4, rnd() * floors * fh, b.d / 2 - 0.4)));
      break;
    }
    case 'shop': case 'cafe': {
      const h = 4.2;
      shopFront(parts, b, h);
      const upper = Math.max(1, Math.round((b.h - h) / fh));
      storeys(parts, { ...b, w: b.w - 1, d: b.d - 1 }, upper, fh, h + 0.4, rnd, 1.6);
      roofGarden(parts, b.w - 1, b.d - 1, h + 0.4 + upper * fh, rnd, 1.6);
      signY = h + 0.25;
      if (b.kind === 'cafe') {
        // Sonnenschirme und Tische auf der Terrasse
        for (let i = 0; i < 3; i++) {
          const x = -b.w / 2 + 2.5 + i * ((b.w - 5) / 2), z = b.d / 2 + 5.5;
          parts.dark.push(box(0.06, 2.3, 0.06, x, 0, z));
          const um = new THREE.ConeGeometry(1.6, 0.6, 16, 1, true); um.translate(x, 2.45, z); parts.accent.push(colorize(um, 0xf3e6cf));
          const tbl = new THREE.CylinderGeometry(0.45, 0.45, 0.05, 20); tbl.translate(x, 0.74, z); parts.wood.push(tbl);
          parts.dark.push(box(0.05, 0.72, 0.05, x, 0, z));
        }
      }
      break;
    }
    case 'house': {
      const floors = Math.round(b.h / 3.3);
      storeys(parts, b, floors, 3.3, 0, rnd, 2.2);
      // geschwungenes Dach mit Solarziegeln
      const roof = new THREE.CylinderGeometry(b.d * 0.62, b.d * 0.62, b.w + 0.8, 24, 1, false, -Math.PI / 2.6, Math.PI / 1.3);
      roof.rotateZ(Math.PI / 2); roof.scale(1, 0.45, 1); roof.translate(0, floors * 3.3 - 0.2, 0);
      parts.solar.push(roof);
      // Gartenhecke
      for (const g of shrubs(10, b.w + 6, 1.5, 0, rnd, 0.6)) { g.translate(0, 0, b.d / 2 + 7); parts.green.push(g); }
      parts.wood.push(box(1.8, 2.3, 0.15, 0, 0, b.d / 2 + 0.1)); // Haustür
      break;
    }
    case 'school': case 'library': case 'hall': case 'office': case 'workshop': {
      const floors = Math.max(1, Math.round(b.h / 4.2));
      storeys(parts, b, floors, 4.2, 0, rnd, b.kind === 'library' ? b.d * 0.45 : 2.5);
      roofGarden(parts, b.w, b.d, floors * 4.2, rnd, b.kind === 'library' ? b.d * 0.45 : 2.5);
      // Holzstützen-Kolonnade vorne
      const n = Math.floor(b.w / 4);
      for (let i = 0; i <= n; i++) parts.wood.push(box(0.4, 4.2, 0.4, -b.w / 2 + (i * b.w) / n, 0, b.d / 2 + 2.2));
      parts.wood.push(box(b.w + 0.6, 0.35, 3.2, 0, 4.2, b.d / 2 + 1.4));
      // Treppe
      for (let i = 0; i < 4; i++) parts.shell.push(box(12 - i * 0.6, 0.16, 0.45, 0, i * 0.16 - 0.3, b.d / 2 + 4.8 - i * 0.45));
      signY = 4.75;
      break;
    }
    case 'station': {
      // geschwungenes Glasdach über Bahnsteig, Säulen aus Holz
      const roof = new THREE.CylinderGeometry(b.d * 0.75, b.d * 0.75, b.w, 40, 1, true, -Math.PI / 3, (Math.PI * 2) / 3);
      roof.rotateZ(Math.PI / 2); roof.scale(1, 0.4, 1); roof.translate(0, b.h - 1, 0);
      parts.glass.push(roof);
      const rib = new THREE.TorusGeometry(b.d * 0.75, 0.12, 8, 40, (Math.PI * 2) / 3); rib.rotateZ(Math.PI / 2 - Math.PI / 3 + Math.PI / 2);
      for (let i = 0; i <= 8; i++) { const g = rib.clone(); g.rotateY(Math.PI / 2); g.scale(1, 0.4, 1); g.translate(-b.w / 2 + (i * b.w) / 8, b.h - 1, 0); parts.wood.push(g); }
      for (let i = 0; i <= 8; i++) for (const z of [-b.d * 0.42, b.d * 0.42]) parts.wood.push(box(0.4, b.h - 2.2, 0.4, -b.w / 2 + (i * b.w) / 8, 0, z));
      parts.shell.push(slab(b.w + 2, b.d, 0.9, 1.5, 0));
      // Lichtband
      parts.light.push(box(b.w, 0.06, 0.25, 0, b.h - 2.3, 0));
      signY = b.h - 2.0;
      break;
    }
    case 'kiosk': {
      const g = new THREE.CylinderGeometry(b.w / 2, b.w / 2, 2.6, 28); g.translate(0, 1.3, 0); parts.glass.push(g);
      const roof = new THREE.CylinderGeometry(b.w / 2 + 1.4, b.w / 2 + 0.4, 0.45, 28); roof.translate(0, 2.9, 0); parts.wood.push(roof);
      parts.green.push(...shrubs(10, b.w, b.w, 3.1, rnd, 0.5));
      signY = 2.3;
      break;
    }
  }
  let sign;
  if (b.sign) sign = { tex: signTexture(b.sign, b.color ?? '#f4f1ea'), w: Math.min(b.w * 0.75, b.sign.length * 0.62 + 1.6), h: 0.9, y: signY || 4.6, z: (b.kind === 'kiosk' ? b.w / 2 + 0.05 : b.d / 2 + (b.kind === 'station' ? -b.d * 0.42 + 0.3 : 0.32)) };
  return { parts, sign };
}

function colorize(g: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  const c = new THREE.Color(hex);
  const n = (g.attributes.position as THREE.BufferAttribute).count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

export function createBuildings(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'buildings';
  const mats = MATS();
  const all: Record<Part, THREE.BufferGeometry[]> = { shell: [], glass: [], wood: [], green: [], solar: [], dark: [], accent: [], light: [] };
  for (const b of BUILDINGS) {
    const { parts, sign } = buildOne(b);
    const y = ground(b.x, b.z) - 0.05;
    const m = new THREE.Matrix4().compose(new THREE.Vector3(b.x, y, b.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), b.rot), new THREE.Vector3(1, 1, 1));
    for (const k of Object.keys(parts) as Part[]) for (const g of parts[k]) {
      const gg = g.index ? g.toNonIndexed() : g;
      for (const name of Object.keys(gg.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(name)) gg.deleteAttribute(name);
      if (!gg.attributes.uv) gg.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((gg.attributes.position as THREE.BufferAttribute).count * 2), 2));
      if (k !== 'accent' && gg.attributes.color) gg.deleteAttribute('color');
      gg.applyMatrix4(m);
      all[k].push(gg);
    }
    if (sign) {
      const mat = new THREE.MeshStandardMaterial({ map: sign.tex, roughness: 0.5, emissive: 0xffffff, emissiveMap: sign.tex, emissiveIntensity: 0.12 });
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(sign.w, sign.h), mat);
      plane.position.set(0, sign.y, sign.z);
      const holder = new THREE.Object3D();
      holder.position.set(b.x, y, b.z); holder.rotation.y = b.rot;
      holder.add(plane);
      group.add(holder);
    }
  }
  for (const k of Object.keys(all) as Part[]) {
    if (!all[k].length) continue;
    const merged = mergeGeometries(all[k], false);
    if (!merged) continue;
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, mats[k]);
    mesh.castShadow = k !== 'light' && k !== 'glass';
    mesh.receiveShadow = true;
    mesh.name = `buildings-${k}`;
    group.add(mesh);
  }
  return group;
}
