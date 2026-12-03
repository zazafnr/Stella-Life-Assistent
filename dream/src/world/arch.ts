// Architektur-Baukasten für „Haven, 2126“: Materialien (Glas mit Fensterraster im Shader, weiße Hüllen, Metall, Lichtbänder, Pflanzen)
// und Formen (abgerundete Platten, Lichtringe, hängende Pflanzen, Büsche, Terrassenbau, Glastürme). Genutzt von buildings.ts und skyline.ts.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type Part = 'glass' | 'glass2' | 'shop' | 'white' | 'metal' | 'wood' | 'leaf' | 'warm' | 'cool' | 'rail' | 'dark' | 'solar';
export type Parts = Record<Part, THREE.BufferGeometry[]>;
export const PARTS: Part[] = ['glass', 'glass2', 'shop', 'white', 'metal', 'wood', 'leaf', 'warm', 'cool', 'rail', 'dark', 'solar'];
export const emptyParts = (): Parts => Object.fromEntries(PARTS.map((k) => [k, []])) as unknown as Parts;

export function rng(seed: number) { seed = Math.abs(Math.floor(seed)) % 2147483647 || 1; return () => ((seed = (seed * 16807) % 2147483647) / 2147483647); }
export const seedOf = (s: string) => s.split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 2147483647, 7);

/**
 * Glas mit Fensterraster: Pfosten, Brüstungsbänder je Geschoss, leicht unterschiedlich spiegelnde Scheiben, vereinzelt warm
 * beleuchtete Räume. Geschosshöhe und Sockelhöhe kommen je Gebäude über das Attribut aArch (Sockel-y, Geschosshöhe).
 */
function glassMaterial(shop = false, silver = false): THREE.MeshPhysicalMaterial {
  const m = shop
    ? new THREE.MeshPhysicalMaterial({ color: 0x2a2620, metalness: 0.35, roughness: 0.05, envMapIntensity: 0.75, clearcoat: 0.8, clearcoatRoughness: 0.03 })
    : silver
      ? new THREE.MeshPhysicalMaterial({ color: 0x8aa2b4, metalness: 0.85, roughness: 0.04, envMapIntensity: 1.9, clearcoat: 0.8, clearcoatRoughness: 0.04 })
      : new THREE.MeshPhysicalMaterial({ color: 0x1b4a72, metalness: 0.72, roughness: 0.05, envMapIntensity: 2.1, clearcoat: 0.8, clearcoatRoughness: 0.04 });
  // Innenräume hinter dem Glas (Interior Mapping): Läden hell und warm, Büros in den Türmen gedämpft
  const inside = shop ? '0.72' : silver ? '0.22' : '0.32';
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aArch;\nvarying vec3 vWPos;\nvarying vec3 vWNor;\nvarying vec2 vArch;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWNor = normalize(mat3(modelMatrix) * objectNormal);\nvArch = aArch;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vWPos; varying vec3 vWNor; varying vec2 vArch;
float gHash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float gFrame; float gRnd; float gSide; vec3 gRoom; float gFacing;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 an = abs(vWNor);
  gSide = 1.0 - smoothstep(0.55, 0.75, an.y);
  bool zAxis = an.x > an.z;
  float u = zAxis ? vWPos.z : vWPos.x;
  float fh = max(vArch.y, 2.5);
  float fy = (vWPos.y - vArch.x) / fh;
  float fl = floor(fy), fv = fract(fy);
  float cu = u / 1.55, cell = floor(cu), cf = fract(cu);
  float mull = 1.0 - smoothstep(0.01, 0.022, cf) * smoothstep(0.99, 0.978, cf);
  float band = 1.0 - smoothstep(0.035, 0.05, fv);
  gFrame = max(mull, band) * gSide;
  gRnd = gHash(vec2(cell, fl) + floor(vWPos.xz / 61.0) * 7.0);
  diffuseColor.rgb = mix(diffuseColor.rgb * (0.93 + 0.14 * gRnd), vec3(0.22, 0.24, 0.27), gFrame);

  // Interior Mapping: Strahl von der Scheibe in einen Raum (Breite 1,55 m, Geschosshöhe, Tiefe 3,4 m)
  vec3 tAx = zAxis ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
  vec3 nIn = -normalize(vec3(vWNor.x, 0.0, vWNor.z) + 1e-5);
  vec3 vd = normalize(vWPos - cameraPosition);
  float rx = dot(vd, tAx), ry = vd.y, rz = max(dot(vd, nIn), 0.02);
  float W = 1.55, D = 3.4;
  float px = cf * W, py = fv * fh;
  float tx = rx > 0.0 ? (W - px) / rx : px / max(-rx, 1e-4);
  float ty = ry > 0.0 ? (fh - py) / ry : py / max(-ry, 1e-4);
  float tz = D / rz;
  float t = min(tx, min(ty, tz));
  vec3 h = vec3(px + rx * t, py + ry * t, rz * t);
  float r2 = gHash(vec2(cell * 1.7 + 3.1, fl * 2.3 + 1.7));
  // Raumfarben: warmes Weiß, Holz, Salbei, Hellgrau – je Raum verschieden
  vec3 wall = r2 < 0.3 ? vec3(0.84, 0.78, 0.68) : r2 < 0.55 ? vec3(0.62, 0.45, 0.30) : r2 < 0.8 ? vec3(0.56, 0.64, 0.55) : vec3(0.74, 0.76, 0.78);
  vec3 room;
  if (t == tz) {
    room = wall * (0.75 + 0.25 * h.y / fh);
    // Regal/Theke als dunkler Streifen an der Rückwand
    room *= 1.0 - 0.35 * step(0.18, h.y / fh) * step(h.y / fh, 0.42) * step(0.15, h.x / W) * step(h.x / W, 0.85);
  } else if (t == ty) {
    if (ry > 0.0) {
      // Decke mit Leuchte in der Raummitte
      float lamp = exp(-dot(vec2(h.x - W * 0.5, h.z - D * 0.45), vec2(h.x - W * 0.5, h.z - D * 0.45)) * 5.0);
      room = vec3(0.92, 0.9, 0.86) * 0.8 + vec3(1.0, 0.86, 0.62) * lamp * 1.6;
    } else {
      room = mix(vec3(0.46, 0.33, 0.22), vec3(0.62, 0.6, 0.57), r2) * (0.55 + 0.45 * h.z / D);
    }
  } else {
    room = wall * 0.78;
  }
  float lit = mix(0.25, 1.0, step(0.22, gRnd));           // manche Räume dunkel (Jalousie, leer)
  room *= lit * (1.0 - 0.55 * h.z / D);                   // nach hinten dunkler
  gRoom = room * vec3(1.0, 0.93, 0.82);                    // warmes Innenlicht
  gFacing = max(dot(-vd, normalize(vWNor)), 0.0);
}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.03 + 0.05 * gRnd, 0.35, gFrame);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.8, gFrame);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
// durchs Glas gesehen: frontal viel Innenraum, flach fast nur Spiegelung (Fresnel)
totalEmissiveRadiance += gRoom * ${inside} * (1.0 - gFrame) * gSide * (1.0 - pow(1.0 - gFacing, 4.0));`);
  };
  m.customProgramCacheKey = () => `haven-glass-${inside}`;
  return m;
}

export function makeMaterials(): Record<Part, THREE.Material> {
  return {
    glass: glassMaterial(),
    // silbrig-helles Glas für Abwechslung in der Skyline
    glass2: glassMaterial(false, true),
    // Schaufenster im Erdgeschoss: warm beleuchtete Innenräume hinter spiegelndem Glas (wie im Zielbild)
    shop: glassMaterial(true),
    white: new THREE.MeshPhysicalMaterial({ color: 0xf2f1ee, roughness: 0.32, metalness: 0.05, clearcoat: 0.5, clearcoatRoughness: 0.2 }),
    metal: new THREE.MeshStandardMaterial({ color: 0xc9ced6, roughness: 0.28, metalness: 0.92, envMapIntensity: 1.3 }),
    wood: new THREE.MeshStandardMaterial({ color: 0xc08a5a, roughness: 0.58, metalness: 0 }),
    leaf: new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.78, metalness: 0 }),
    warm: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffd7a0, emissiveIntensity: 3.2, roughness: 1 }),
    cool: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x8ae9ff, emissiveIntensity: 4.0, roughness: 1 }),
    rail: new THREE.MeshPhysicalMaterial({ color: 0xcfe6f2, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.28, depthWrite: false }),
    dark: new THREE.MeshStandardMaterial({ color: 0x24282e, roughness: 0.45, metalness: 0.5 }),
    solar: new THREE.MeshStandardMaterial({ color: 0x18233a, roughness: 0.16, metalness: 0.7, envMapIntensity: 1.4 }),
  };
}

export function roundedRect(w: number, d: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  addRounded(s, w, d, r);
  return s;
}
function addRounded(s: THREE.Path, w: number, d: number, r: number, cw = true) {
  const x = -w / 2, y = -d / 2;
  r = Math.max(0.01, Math.min(r, w / 2 - 0.01, d / 2 - 0.01));
  if (cw) {
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + d - r); s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
    s.lineTo(x + r, y + d); s.quadraticCurveTo(x, y + d, x, y + d - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  } else {
    s.moveTo(x + r, y); s.quadraticCurveTo(x, y, x, y + r); s.lineTo(x, y + d - r);
    s.quadraticCurveTo(x, y + d, x + r, y + d); s.lineTo(x + w - r, y + d);
    s.quadraticCurveTo(x + w, y + d, x + w, y + d - r); s.lineTo(x + w, y + r);
    s.quadraticCurveTo(x + w, y, x + w - r, y); s.lineTo(x + r, y);
  }
}

/** abgerundete Platte, Unterseite auf y */
export function slab(w: number, d: number, h: number, r: number, y: number, bevel = 0.06, seg = 8): THREE.BufferGeometry {
  bevel = Math.min(bevel, h / 2 - 0.005, w / 4, d / 4);
  const g = new THREE.ExtrudeGeometry(roundedRect(w - bevel * 2, d - bevel * 2, Math.max(0.05, r - bevel)), { depth: Math.max(0.01, h - bevel * 2), bevelEnabled: bevel > 0.004, bevelSize: bevel, bevelThickness: bevel, bevelSegments: bevel > 0.1 ? 3 : 1, curveSegments: seg });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y + Math.max(0, bevel), 0);
  return g;
}

/** Ring entlang des Umrisses (Lichtband, Geländer): außen w×d, Breite t, Höhe h */
export function ring(w: number, d: number, r: number, t: number, h: number, y: number, seg = 8): THREE.BufferGeometry {
  const s = roundedRect(w, d, r);
  const hole = new THREE.Path();
  addRounded(hole, w - t * 2, d - t * 2, Math.max(0.02, r - t), false);
  s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: seg });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y, 0);
  return g;
}

export function box(w: number, h: number, d: number, x: number, y: number, z: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y + h / 2, z); return g;
}

/** Punkte entlang des Umrisses mit Normale nach außen (x, z, nx, nz) */
export function outline(w: number, d: number, r: number, step: number): [number, number, number, number][] {
  const s = roundedRect(w, d, r);
  const n = Math.max(8, Math.round(s.getLength() / step));
  const pts = s.getSpacedPoints(n);
  const out: [number, number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[i]!, b = pts[(i + 1) % n]!;
    const tx = b.x - a.x, tz = -(b.y - a.y);
    const l = Math.hypot(tx, tz) || 1;
    let nx = tz / l, nz = -tx / l;
    if (nx * a.x + nz * -a.y < 0) { nx = -nx; nz = -nz; }
    out.push([a.x, -a.y, nx, nz]);
  }
  return out;
}

const GREENS = [0x3f7d34, 0x4f8f3a, 0x5e9c3f, 0x2f6a35, 0x6fa846, 0x3b7442, 0x8dbb4f];
export function tint(g: THREE.BufferGeometry, hex: number, jitter = 0.08, rnd: () => number = Math.random): THREE.BufferGeometry {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 }; c.getHSL(hsl);
  c.setHSL(hsl.h + (rnd() - 0.5) * jitter * 0.4, hsl.s, Math.max(0, Math.min(1, hsl.l * (1 + (rnd() - 0.5) * jitter * 3))));
  const n = (g.attributes.position as THREE.BufferAttribute).count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

function blob(size: number, rnd: () => number, sy = 0.8, detail = 0): THREE.BufferGeometry {
  // weich schattiert (gemeinsame Ecken), wirkt wie Laub statt wie kantige Steine
  const base = detail < 0 ? new THREE.OctahedronGeometry(size, 0) : new THREE.IcosahedronGeometry(size, detail);
  const g = mergeVertices(base.deleteAttribute('normal').deleteAttribute('uv'));
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let k = 0; k < p.count; k++) p.setXYZ(k, p.getX(k) * (0.85 + rnd() * 0.3), p.getY(k) * sy * (0.85 + rnd() * 0.3), p.getZ(k) * (0.85 + rnd() * 0.3));
  g.computeVertexNormals();
  return g;
}

/** Busch-Klumpen um (x, y, z) */
export function bush(parts: Parts, x: number, y: number, z: number, size: number, rnd: () => number) {
  const n = 2 + Math.floor(rnd() * 3);
  const col = GREENS[Math.floor(rnd() * GREENS.length)]!;
  for (let i = 0; i < n; i++) {
    const g = blob(size * (0.55 + rnd() * 0.5), rnd, 0.8, 0);
    g.translate(x + (rnd() - 0.5) * size, y + size * 0.4 + rnd() * size * 0.3, z + (rnd() - 0.5) * size);
    parts.leaf.push(tint(g, col, 0.1, rnd));
  }
}

/** kleiner Baum im Pflanzkübel (Dachgärten, Himmelsgärten) */
export function smallTree(parts: Parts, x: number, y: number, z: number, h: number, rnd: () => number) {
  const tr = new THREE.CylinderGeometry(0.07 * h / 3, 0.11 * h / 3, h * 0.55, 6); tr.translate(x, y + h * 0.27, z); parts.wood.push(tr);
  const col = GREENS[Math.floor(rnd() * GREENS.length)]!;
  for (let i = 0; i < 4; i++) {
    const g = blob(h * (0.22 + rnd() * 0.12), rnd, 0.75, 1);
    g.translate(x + (rnd() - 0.5) * h * 0.35, y + h * (0.6 + rnd() * 0.3), z + (rnd() - 0.5) * h * 0.35);
    parts.leaf.push(tint(g, col, 0.12, rnd));
  }
}

/** hängende Pflanzen von einer Kante (Stränge aus Blattklumpen) */
export function vines(parts: Parts, pts: [number, number, number, number][], y: number, rnd: () => number, density: number, maxLen: number) {
  for (const [x, z, nx, nz] of pts) {
    if (rnd() > density) continue;
    // feine Ranke: viele kleine Blattbüschel, nach unten dünner, leicht schwingend
    const len = 2 + Math.floor(rnd() * maxLen * 1.6);
    const col = GREENS[Math.floor(rnd() * GREENS.length)]!;
    const sway = (rnd() - 0.5) * 0.5;
    for (let i = 0; i < len; i++) {
      const s = 0.2 * (1 - (i / (len + 1)) * 0.6) * (0.8 + rnd() * 0.45);
      const g = blob(s, rnd, 1.5, -1); // Oktaeder (8 Dreiecke): Ranken sind zahlreich
      const o = 0.1 + rnd() * 0.08;
      const k = i / len;
      g.translate(x + nx * o + (rnd() - 0.5) * 0.14 + sway * k * k * -nz, y - 0.1 - i * 0.27, z + nz * o + (rnd() - 0.5) * 0.14 + sway * k * k * nx);
      parts.leaf.push(tint(g, col, 0.15, rnd));
    }
  }
}

export interface TerraceOpts { w: number; d: number; h: number; fh?: number; round?: number; setback?: number; greenery?: number; shopFront?: boolean; roofTrees?: boolean; light?: 'warm' | 'cool'; detail?: 1 | 0; /** Erdgeschoss ohne Glaskern (echter Innenraum, interiors.ts) */ open?: boolean; }

/**
 * Terrassenbau wie im Zielbild: gestapelte, abgerundete Geschosse mit dicker weißer Kante, Lichtband darunter,
 * zurückgesetzter Glasfassade, Glasgeländer, Pflanzen auf und hängend unter der Kante. Obere Geschosse treten zurück.
 */
export function terrace(parts: Parts, o: TerraceOpts, rnd: () => number): { top: number; front: number } {
  const fh = o.fh ?? 3.8;
  const floors = Math.max(1, Math.round(o.h / fh));
  const R = o.round ?? Math.min(o.w, o.d) * 0.32;
  const green = o.greenery ?? 0.5;
  let w = o.w, d = o.d, cz = 0;
  for (let f = 0; f < floors; f++) {
    const y = f * fh;
    if (f > 0) { const sb = o.setback ?? 0.9; w = Math.max(6, w - sb * (0.6 + rnd() * 0.8)); const dd = sb * (0.6 + rnd() * 0.9); d = Math.max(6, d - dd); cz -= dd / 2; }
    const inset = f === 0 && o.shopFront ? 0.9 : 1.6;
    const core = slab(w - inset * 2, d - inset * 2, fh - 0.55, Math.max(0.3, R - inset), y, 0.02, 10);
    core.translate(0, 0, cz);
    if (!(f === 0 && o.open)) (f === 0 && o.shopFront ? parts.shop : parts.glass).push(core);
    const plate = slab(w, d, 0.6, R, y + fh - 0.6, 0.24, 10); plate.translate(0, 0, cz); parts.white.push(plate);
    const strip = ring(w - 0.24, d - 0.24, Math.max(0.2, R - 0.12), 0.14, 0.06, y + fh - 0.66, 10); strip.translate(0, 0, cz); parts[o.light ?? 'warm'].push(strip);
    if (o.detail === 0) continue;
    // Geländer und Pflanzen auf der Kante darüber
    if (f < floors - 1 || true) {
      const rail = ring(w - 0.1, d - 0.1, Math.max(0.2, R - 0.05), 0.04, 1.0, y + fh, 10); rail.translate(0, 0, cz); parts.rail.push(rail);
    }
    const edge = outline(w - 0.9, d - 0.9, Math.max(0.3, R - 0.45), 2.4);
    for (const [x, z] of edge) if (rnd() < green * 0.7) bush(parts, x, y + fh, z + cz, 0.55, rnd);
    const hang = outline(w - 0.1, d - 0.1, Math.max(0.3, R - 0.05), 1.15).map(([x, z, nx, nz]) => [x, z + cz, nx, nz] as [number, number, number, number]);
    if (f > 0 || !o.shopFront) vines(parts, hang, y + fh - 0.6, rnd, green * 0.62, 3 + Math.round(green * 4));
  }
  // Dach: Garten, Bäumchen, Solar
  const top = floors * fh;
  parts.leaf.push(tint(slab(w - 1.2, d - 1.2, 0.35, Math.max(0.3, R - 0.6), top, 0.05).translate(0, 0, cz), 0x4f7d39, 0.05, rnd));
  if (o.detail !== 0) {
    const n = Math.round((w * d) / 30);
    for (let i = 0; i < n; i++) bush(parts, (rnd() - 0.5) * (w - 4), top + 0.3, cz + (rnd() - 0.5) * (d - 4), 0.7, rnd);
    if (o.roofTrees !== false) for (let i = 0; i < Math.max(1, Math.round(w / 10)); i++) smallTree(parts, (rnd() - 0.5) * (w - 5), top + 0.3, cz + (rnd() - 0.5) * (d - 5), 3 + rnd() * 2.5, rnd);
    for (let i = 0; i < Math.max(1, Math.floor(w / 7)); i++) parts.solar.push(box(3, 0.08, 1.8, -w / 2 + 3 + i * 4.5, top + 1.0, cz - d * 0.2).rotateX(0));
  }
  return { top, front: o.d / 2 };
}

export interface TowerOpts { w: number; d: number; h: number; style: 0 | 1 | 2 | 3; detail: 0 | 1; light?: 'warm' | 'cool'; glass?: 'glass' | 'glass2'; }

/**
 * Glasturm. Stile: 0 = gedreht und verjüngt, 1 = gestuft mit Metall-Lamellen, 2 = gerundet mit Himmelsgärten, 3 = Nadel mit Spitze.
 * detail 0 = für die ferne Skyline (Geschosse zusammengefasst, keine Pflanzen).
 */
export function tower(parts: Parts, o: TowerOpts, rnd: () => number): number {
  const fh = 3.6 * (o.detail === 0 ? 4 : 1);
  const floors = Math.max(3, Math.round(o.h / fh));
  const twist = o.style === 0 ? (0.4 + rnd() * 0.6) * (rnd() < 0.5 ? -1 : 1) : 0;
  const taper = o.style === 0 ? 0.25 + rnd() * 0.2 : o.style === 3 ? 0.55 : o.style === 2 ? 0.12 : 0;
  const R0 = Math.min(o.w, o.d) * (o.style === 1 ? 0.12 : o.style === 3 ? 0.48 : 0.34);
  const gardenEvery = o.style === 2 ? 7 : o.style === 0 ? 11 : 0;
  const light = o.light ?? 'cool';
  let y = 0;
  let k = 1;
  for (let f = 0; f < floors; f++) {
    const t = f / floors;
    k = o.style === 1 ? (t < 0.45 ? 1 : t < 0.75 ? 0.82 : 0.64) : 1 - taper * Math.pow(t, 1.4);
    const w = o.w * k, d = o.d * k, R = Math.max(0.3, R0 * k);
    const rot = twist * t;
    const garden = o.detail === 1 && gardenEvery > 0 && f > 2 && f % gardenEvery === 0;
    const gi = garden ? 2.2 : 0;
    const g = slab(w - gi * 2, d - gi * 2, fh, Math.max(0.3, R - gi), y, 0.02, o.detail ? 10 : 6);
    g.rotateY(rot); parts[o.glass ?? 'glass'].push(g);
    if (o.detail === 1 || f % 2 === 0) {
      const p = slab(w + 0.25, d + 0.25, o.detail ? 0.22 : 0.5, R + 0.12, y + fh - (o.detail ? 0.22 : 0.5), 0.05, o.detail ? 10 : 6);
      p.rotateY(rot); parts[o.style === 1 ? 'metal' : 'white'].push(p);
    }
    if (garden) {
      for (const [x, z] of outline(w - 1.5, d - 1.5, Math.max(0.3, R - 0.7), 2.2)) { const q = new THREE.Vector3(x, 0, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), rot); if (rnd() < 0.7) bush(parts, q.x, y, q.z, 0.75, rnd); }
      for (let i = 0; i < 4; i++) { const a = rnd() * Math.PI * 2; smallTree(parts, Math.cos(a) * (w / 2 - 1.2), y, Math.sin(a) * (d / 2 - 1.2), 3 + rnd() * 1.5, rnd); }
      const lr = ring(w + 0.1, d + 0.1, R + 0.05, 0.12, 0.07, y + fh - 0.3); lr.rotateY(rot); parts[light].push(lr);
    }
    // Metall-Lamellen (Stil 1)
    if (o.style === 1 && o.detail === 1) {
      const n = Math.floor(w / 2.4);
      for (let i = 0; i <= n; i++) {
        const x = -w / 2 + 0.6 + (i * (w - 1.2)) / Math.max(1, n);
        parts.metal.push(box(0.22, fh, 0.9, x, y, d / 2 + 0.2), box(0.22, fh, 0.9, x, y, -d / 2 - 0.2));
      }
    }
    y += fh;
  }
  // Lichtband oben
  const wt = o.w * k, dt = o.d * k, Rt = Math.max(0.3, R0 * k);
  parts[light].push(ring(wt + 0.3, dt + 0.3, Rt + 0.15, 0.2, 0.35, y - 0.2).rotateY(twist));
  // Krone
  if (o.style === 3 || o.style === 0) {
    const sp = new THREE.CylinderGeometry(0.15, Math.min(wt, dt) * 0.18, o.h * (o.style === 3 ? 0.22 : 0.1), 10); sp.translate(0, y + o.h * (o.style === 3 ? 0.11 : 0.05), 0); parts.metal.push(sp);
    const tip = new THREE.SphereGeometry(0.45, 10, 8); tip.translate(0, y + o.h * (o.style === 3 ? 0.22 : 0.1), 0); parts[light].push(tip);
  } else {
    parts.leaf.push(tint(slab(wt - 1, dt - 1, 0.4, Math.max(0.3, Rt - 0.5), y, 0.05), 0x4f7d39, 0.05, rnd));
    if (o.detail) for (let i = 0; i < 3; i++) smallTree(parts, (rnd() - 0.5) * (wt - 4), y + 0.4, (rnd() - 0.5) * (dt - 4), 3 + rnd() * 2, rnd);
  }
  return y;
}

/** Leuchtreklame / Infotafel (englisch), als Textur */
export function holoTexture(lines: [string, string], hue: number): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 1024;
  const g = c.getContext('2d')!;
  const gr = g.createLinearGradient(0, 0, 0, 1024);
  gr.addColorStop(0, `hsl(${hue},85%,62%)`); gr.addColorStop(0.55, `hsl(${(hue + 40) % 360},80%,48%)`); gr.addColorStop(1, `hsl(${(hue + 80) % 360},75%,30%)`);
  g.fillStyle = gr; g.fillRect(0, 0, 512, 1024);
  g.globalAlpha = 0.25; g.fillStyle = '#fff';
  for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(256 + Math.sin(i * 1.7) * 160, 300 + i * 70, 40 + i * 12, 0, Math.PI * 2); g.fill(); }
  g.globalAlpha = 1; g.fillStyle = '#fff'; g.textAlign = 'center';
  g.font = '700 86px Geist, system-ui, sans-serif'; g.fillText(lines[0], 256, 760, 470);
  g.font = '400 40px Geist, system-ui, sans-serif'; g.fillText(lines[1], 256, 830, 470);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/** Geometrien eines Gebäudes in die Welt setzen und nach Material + Kachel sammeln (für Frustum-Culling und Schatten) */
export function place(all: Map<string, THREE.BufferGeometry[]>, parts: Parts, m: THREE.Matrix4, baseY: number, fh: number, cell = 200) {
  const pos = new THREE.Vector3().setFromMatrixPosition(m);
  const key = `${Math.floor(pos.x / cell)},${Math.floor(pos.z / cell)}`;
  for (const k of PARTS) for (const g of parts[k]) {
    let gg = g.index ? g.toNonIndexed() : g;
    for (const name of Object.keys(gg.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(name)) gg.deleteAttribute(name);
    const n = (gg.attributes.position as THREE.BufferAttribute).count;
    if (!gg.attributes.uv) gg.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    if (k === 'leaf') { if (!gg.attributes.color) tint(gg, 0x4f8f3a, 0); } else if (gg.attributes.color) gg.deleteAttribute('color');
    if (k === 'glass' || k === 'glass2' || k === 'shop') { const a = new Float32Array(n * 2); for (let i = 0; i < n; i++) { a[i * 2] = baseY; a[i * 2 + 1] = fh; } gg.setAttribute('aArch', new THREE.BufferAttribute(a, 2)); }
    gg.applyMatrix4(m);
    const id = `${k}|${key}`;
    let list = all.get(id); if (!list) all.set(id, (list = []));
    list.push(gg);
    gg = null as unknown as THREE.BufferGeometry;
  }
}
