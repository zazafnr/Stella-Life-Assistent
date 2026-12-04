// Straßen von „Haven, 2126“: Fahrbahn für Schwebeautos (dunkler Belag, Spurlinien, LED-Nägel, Abhebezonen an den Enden),
// Bordsteine, Scooter-Spur, Pflanzstreifen, Gehsteig mit Platten, Zebrastreifen, Einmündung. Dazu Stadtmöbel (Bänke, Mülleimer,
// Info-Stelen, Scooter-Stationen, Poller) und kleine Lieferroboter auf den Gehsteigen. Grundriss in layout.ts (STREETS, PROFILE).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { STREETS, PROFILE, SPOTS, type Street, type V2, project, pointAt, lineLength } from './layout';
import { ground } from './terrain';
import { slab } from './arch';

// Zonen im Querschnitt (Vertex-Attribut aZone)
const ROAD = 0, CURB = 1, BIKE = 2, BED = 3, WALK = 4, EDGE = 5, JOIN = 6;
interface Band { a: number; b: number; h: number; z: number; }

/** Lage einer Straße: Länge, Querungen und Einmündungen als Strecke entlang der Mittellinie */
export interface StreetInfo { st: Street; len: number; cross: number[]; joins: { at: number; side: number; w: number }[]; }
export const STREET_INFO: StreetInfo[] = STREETS.map((st) => ({
  st, len: lineLength(st.pts),
  cross: st.cross.map(([x, z]) => project(st.pts, x, z).along),
  joins: st.joins.map((j) => { const p = project(st.pts, j.at[0], j.at[1] + 5); return { at: project(st.pts, j.at[0], j.at[1]).along, side: p.side, w: j.w }; }),
}));

/** Querschnitt einer Seite, je nachdem ob hier gequert wird oder eine Straße einmündet */
function bands(kind: Street['kind'], mode: 'normal' | 'cross' | 'join'): Band[] {
  const P = PROFILE[kind];
  if (kind === 'lane') return [
    { a: 0, b: P.road, h: 0.02, z: ROAD }, { a: P.road, b: P.curb, h: mode === 'normal' ? 0.13 : 0.03, z: CURB },
    { a: P.curb, b: P.walk - 0.2, h: 0.03, z: WALK }, { a: P.walk - 0.2, b: P.walk, h: 0.05, z: EDGE },
  ];
  if (mode === 'join') return [
    { a: 0, b: P.road, h: 0.02, z: ROAD }, { a: P.road, b: P.curb, h: 0.02, z: JOIN },
    { a: P.curb, b: P.bike, h: 0.02, z: BIKE }, { a: P.bike, b: P.walk, h: 0.02, z: JOIN },
  ];
  if (mode === 'cross') return [
    { a: 0, b: P.road, h: 0.02, z: ROAD }, { a: P.road, b: P.curb, h: 0.03, z: CURB },
    { a: P.curb, b: P.bike, h: 0.02, z: BIKE }, { a: P.bike, b: P.walk - 0.2, h: 0.03, z: WALK }, { a: P.walk - 0.2, b: P.walk, h: 0.05, z: EDGE },
  ];
  return [
    { a: 0, b: P.road, h: 0.02, z: ROAD }, { a: P.road, b: P.curb, h: 0.13, z: CURB },
    { a: P.curb, b: P.bike, h: 0.02, z: BIKE }, { a: P.bike, b: P.bike + 0.15, h: 0.16, z: CURB },
    { a: P.bike + 0.15, b: P.green - 0.15, h: 0.11, z: BED }, { a: P.green - 0.15, b: P.green, h: 0.16, z: CURB },
    { a: P.green, b: P.walk - 0.2, h: 0.03, z: WALK }, { a: P.walk - 0.2, b: P.walk, h: 0.05, z: EDGE },
  ];
}

const CROSS_HALF = 2.2;
function modeAt(info: StreetInfo, s: number, side: number): 'normal' | 'cross' | 'join' {
  for (const j of info.joins) if (j.side === side && Math.abs(s - j.at) < j.w / 2) return 'join';
  for (const c of info.cross) if (Math.abs(s - c) < CROSS_HALF) return 'cross';
  return 'normal';
}

/** Mittelpunkt und Querrichtung bei Strecke s (Richtung über ±0,6 m gemittelt, damit Ecken keine Lücken reißen) */
function frame(pts: V2[], s: number, len: number) {
  const a = pointAt(pts, Math.max(0, s - 0.6)), b = pointAt(pts, Math.min(len, s + 0.6)), c = pointAt(pts, s);
  let dx = b.x - a.x, dz = b.z - a.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
  return { x: c.x, z: c.z, dx, dz, nx: -dz, nz: dx };
}

function ribbon(info: StreetInfo): THREE.BufferGeometry {
  const { st, len } = info;
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], zone: number[] = [];
  const quad = (p: number[][], n: number[][], u: number[][], z: number) => {
    // p: 4 Ecken → zwei Dreiecke; Umlaufsinn passend zur gewünschten Normale (sonst gilt die Fläche als Rückseite und wird dunkel)
    const [a, b, c] = [p[0]!, p[1]!, p[2]!];
    const e1 = [b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!], e2 = [c[0]! - a[0]!, c[1]! - a[1]!, c[2]! - a[2]!];
    const gn = [e1[1]! * e2[2]! - e1[2]! * e2[1]!, e1[2]! * e2[0]! - e1[0]! * e2[2]!, e1[0]! * e2[1]! - e1[1]! * e2[0]!];
    const flip = gn[0]! * n[0]![0]! + gn[1]! * n[0]![1]! + gn[2]! * n[0]![2]! < 0;
    for (const i of flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) { pos.push(...p[i]!); nor.push(...n[i]!); uv.push(...u[i]!); zone.push(z); }
  };
  const marks = new Set<number>([0, len]);
  for (let s = 0; s < len; s += 1.5) marks.add(s);
  for (const c of info.cross) { marks.add(c - CROSS_HALF); marks.add(c + CROSS_HALF); }
  for (const j of info.joins) { marks.add(j.at - j.w / 2); marks.add(j.at + j.w / 2); }
  const S = [...marks].filter((s) => s >= 0 && s <= len).sort((a, b) => a - b);
  const at = (f: ReturnType<typeof frame>, u: number, h: number) => { const x = f.x + f.nx * u, z = f.z + f.nz * u; return [x, ground(x, z) + h, z]; };
  const up = [0, 1, 0];
  let prev: [Band[], Band[]] | null = null;
  for (let i = 0; i < S.length - 1; i++) {
    const s0 = S[i]!, s1 = S[i + 1]!, sm = (s0 + s1) / 2;
    const f0 = frame(st.pts, s0, len), f1 = frame(st.pts, s1, len);
    const sides: [Band[], Band[]] = [bands(st.kind, modeAt(info, sm, 1)), bands(st.kind, modeAt(info, sm, -1))];
    sides.forEach((list, k) => {
      const sg = k === 0 ? 1 : -1;
      list.forEach((bd, bi) => {
        const ua = bd.a * sg, ub = bd.b * sg;
        // Oberseite
        const q = sg > 0 ? [at(f0, ua, bd.h), at(f1, ua, bd.h), at(f1, ub, bd.h), at(f0, ub, bd.h)] : [at(f0, ub, bd.h), at(f1, ub, bd.h), at(f1, ua, bd.h), at(f0, ua, bd.h)];
        const qu = sg > 0 ? [[ua, s0], [ua, s1], [ub, s1], [ub, s0]] : [[ub, s0], [ub, s1], [ua, s1], [ua, s0]];
        quad(q, [up, up, up, up], qu, bd.z);
        // Seitenflächen: zur Nachbarzone (außen) bzw. zum Gelände am Rand
        const next = list[bi + 1];
        const hOut = next ? next.h : -0.12;
        if (Math.abs(hOut - bd.h) > 0.005) {
          const lo = Math.min(hOut, bd.h), hi = Math.max(hOut, bd.h);
          const n0 = [f0.nx * sg, 0, f0.nz * sg], n1 = [f1.nx * sg, 0, f1.nz * sg];
          quad([at(f0, ub, lo), at(f1, ub, lo), at(f1, ub, hi), at(f0, ub, hi)], [n0, n1, n1, n0], [[ub, s0], [ub, s1], [ub, s1], [ub, s0]], bd.h > hOut ? (bd.z === EDGE ? EDGE : CURB) : CURB);
        }
      });
    });
    // Stirnflächen, wo erhöhte Zonen beginnen oder enden (Zebrastreifen, Einmündung, Straßenende)
    const caps = (list: Band[], s: number, f: ReturnType<typeof frame>, sg: number, dir: number) => {
      for (const bd of list) if (bd.h > 0.06) {
        const n = [f.dx * dir, 0, f.dz * dir];
        quad([at(f, bd.a * sg, -0.05), at(f, bd.b * sg, -0.05), at(f, bd.b * sg, bd.h), at(f, bd.a * sg, bd.h)], [n, n, n, n], [[bd.a * sg, s], [bd.b * sg, s], [bd.b * sg, s], [bd.a * sg, s]], CURB);
      }
    };
    const changed = (a: Band[], b: Band[]) => a.length !== b.length || a.some((x, j) => Math.abs(x.h - b[j]!.h) > 0.005);
    for (let k = 0; k < 2; k++) {
      const sg = k === 0 ? 1 : -1;
      if (!prev) caps(sides[k]!, s0, f0, sg, -1);
      else if (changed(prev[k]!, sides[k]!)) { caps(prev[k]!, s0, f0, sg, 1); caps(sides[k]!, s0, f0, sg, -1); }
      if (i === S.length - 2) caps(sides[k]!, s1, f1, sg, 1);
    }
    prev = sides;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aZone', new THREE.Float32BufferAttribute(zone, 1));
  g.computeBoundingSphere();
  return g;
}

function streetMaterial(info: StreetInfo): THREE.MeshStandardMaterial {
  const cross = [...info.cross, -1e4, -1e4, -1e4, -1e4].slice(0, 4);
  const uniforms = {
    uLen: { value: info.len }, uKind: { value: info.st.kind === 'lane' ? 1 : 0 }, uLift: { value: info.st.traffic ? 1 : 0 },
    uCross: { value: new THREE.Vector4(...(cross as [number, number, number, number])) },
  };
  const m = new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aZone; varying float vZone; varying vec2 vSt; varying vec3 vW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvZone = aZone; vSt = uv; vW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vZone; varying vec2 vSt; varying vec3 vW;
        uniform float uLen, uKind, uLift; uniform vec4 uCross;
        float sh1(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float svn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(sh1(i),sh1(i+vec2(1,0)),f.x), mix(sh1(i+vec2(0,1)),sh1(i+vec2(1,1)),f.x), f.y); }
        vec3 stCol; float stRough; vec3 stEmis;
        float band(float x, float a, float b, float aa){ return smoothstep(a-aa, a+aa, x) * (1.0 - smoothstep(b-aa, b+aa, x)); }
        void street(){
          float u = vSt.x, v = vSt.y, au = abs(u);
          float z = floor(vZone + 0.5);
          float aa = max(fwidth(u), fwidth(v)) * 0.75 + 0.004;
          float grain = svn(vW.xz*9.0)*0.5 + svn(vW.xz*31.0)*0.5;
          float macro = svn(vW.xz*0.12);
          float dc = 1e3;
          for (int i = 0; i < 4; i++) dc = min(dc, abs(v - uCross[i]));
          float zebra = 1.0 - smoothstep(2.0 - aa, 2.0 + aa, dc);
          stEmis = vec3(0.0); stRough = 0.85;
          if (z < 0.5 || z > 5.5) {
            // Fahrbahn: dunkler, feiner Belag
            vec3 c = vec3(0.075, 0.08, 0.088) * (0.82 + 0.36*grain) * (0.9 + 0.2*macro);
            stRough = 0.62 + 0.2*grain;
            float paint = 0.0;
            if (z < 0.5 && uKind < 0.5) {
              // Mittellinie gestrichelt, Randlinien durchgezogen
              paint = max(paint, (1.0 - smoothstep(0.06 - aa, 0.06 + aa, au)) * step(fract(v / 6.0), 0.5));
              paint = max(paint, band(au, 3.0, 3.12, aa));
              // Abhebezonen an den Enden: Pfeile in Fahrtrichtung
              if (uLift > 0.5 && (v < 26.0 || v > uLen - 26.0) && au > 0.35 && au < 2.95) {
                float lu = au - 1.65, sgn = sign(u);
                float ch = fract((v * sgn - abs(lu) * 0.9) / 3.2);
                float chev = band(ch, 0.0, 0.16, 0.02) * (1.0 - smoothstep(1.05, 1.15, abs(lu)));
                c = mix(c, vec3(0.25, 0.55, 0.62), chev * 0.85);
                stEmis += vec3(0.05, 0.35, 0.45) * chev;
              }
              // LED-Nägel in der Mitte und an den Rändern
              float nail = 1.0 - smoothstep(0.055, 0.08, length(vec2(u, mod(v, 6.0) - 4.5)));
              nail = max(nail, 1.0 - smoothstep(0.05, 0.075, length(vec2(au - 3.25, mod(v + 2.0, 4.0) - 2.0))));
              stEmis += vec3(0.35, 1.6, 2.2) * nail;
            }
            if (z < 0.5 && uKind > 0.5) {
              // Wohnstraße: nur warme Leuchtnägel am Rand
              float nail = 1.0 - smoothstep(0.05, 0.075, length(vec2(au - 2.45, mod(v, 5.0) - 2.5)));
              stEmis += vec3(1.6, 1.0, 0.45) * nail;
            }
            paint = max(paint, zebra * step(0.5, fract(u / 1.0 + 0.25)) * step(au, 3.25));
            c = mix(c, vec3(0.78, 0.78, 0.76) * (0.9 + 0.15*grain), paint);
            stRough = mix(stRough, 0.5, paint);
            stCol = c;
          } else if (z < 1.5) {
            stCol = vec3(0.66, 0.65, 0.62) * (0.88 + 0.18*grain);
            stRough = 0.82;
          } else if (z < 2.5) {
            // Scooter-Spur: rötlicher Belag, weiße Randlinie, Pfeile alle 30 m
            vec3 c = vec3(0.34, 0.13, 0.09) * (0.85 + 0.3*grain) * (0.92 + 0.16*macro);
            float paint = band(au, 5.0, 5.1, aa);
            float sgn = sign(u);
            float bu = au - 4.4, bv = (mod(v, 30.0) - 15.0) * sgn;
            float shaft = (1.0 - smoothstep(0.06 - aa, 0.06 + aa, abs(bu))) * band(bv, -1.0, 0.25, aa);
            float head = step(0.25, bv) * step(bv, 0.95) * (1.0 - smoothstep((0.95 - bv) * 0.55 - aa, (0.95 - bv) * 0.55 + aa, abs(bu)));
            paint = max(paint, max(shaft, head));
            // Radfurt am Zebrastreifen: rot weiter, Ränder als weiße Blöcke
            float furt = band(dc, 2.05, 2.3, aa) * step(0.5, fract(au / 0.5));
            paint = max(paint, furt);
            c = mix(c, vec3(0.8, 0.79, 0.76), paint);
            stCol = c; stRough = mix(0.7, 0.5, paint);
          } else if (z < 3.5) {
            // Pflanzstreifen: Rindenmulch
            float chip = svn(vW.xz * 38.0);
            stCol = mix(vec3(0.075, 0.05, 0.032), vec3(0.16, 0.105, 0.065), chip) * (0.85 + 0.3*grain);
            stRough = 1.0;
          } else if (z < 4.5) {
            // Gehsteig: helle Platten 60×60 im Raster der Straße
            // große Platten 1,2 × 0,6 im Läuferverband, feine helle Fugen (kein dunkles Raster)
            vec2 q = vec2(u / 0.6, v / 1.2);
            q.y += mod(floor(q.x), 2.0) * 0.5;
            vec2 c = floor(q), f = fract(q);
            float e = min(min(f.x, 1.0 - f.x) * 0.6, min(f.y, 1.0 - f.y) * 1.2);
            float joint = (1.0 - smoothstep(0.003, 0.008 + aa, e)) * (1.0 - smoothstep(0.02, 0.06, aa));
            float t = sh1(c);
            vec3 col = vec3(0.64, 0.61, 0.56) * (0.94 + 0.08*t) * (0.9 + 0.18*grain) * (0.95 + 0.1*macro);
            stCol = mix(col, col * 0.8, joint);
            stRough = mix(0.78, 0.95, joint);
          } else {
            // Randstein zum Rasen: dunkler Granit
            stCol = vec3(0.33, 0.33, 0.34) * (0.8 + 0.35*sh1(floor(vW.xz * 30.0)));
            stRough = 0.7;
          }
        }`)
      .replace('#include <map_fragment>', 'street();\ndiffuseColor.rgb *= stCol;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = stRough;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += stEmis;');
  };
  m.customProgramCacheKey = () => 'street-v3';
  return m;
}

// ── Stadtmöbel ──
export type Mat = 'white' | 'metal' | 'dark' | 'wood' | 'cool' | 'warm' | 'orange';
export function furnitureMaterials(): Record<Mat, THREE.Material> {
  return {
    white: new THREE.MeshStandardMaterial({ color: 0xeeede9, roughness: 0.35, metalness: 0.05 }),
    metal: new THREE.MeshStandardMaterial({ color: 0xb9bec6, roughness: 0.3, metalness: 0.9, envMapIntensity: 1.2 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x2b2f35, roughness: 0.5, metalness: 0.4 }),
    wood: new THREE.MeshStandardMaterial({ color: 0xb98556, roughness: 0.6 }),
    cool: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x8ae9ff, emissiveIntensity: 3.2 }),
    warm: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffc98a, emissiveIntensity: 2.6 }),
    orange: new THREE.MeshStandardMaterial({ color: 0xe8743a, roughness: 0.5 }),
  };
}
export type Kit = Record<Mat, THREE.BufferGeometry[]>;
export const newKit = (): Kit => ({ white: [], metal: [], dark: [], wood: [], cool: [], warm: [], orange: [] });
export const cyl = (r0: number, r1: number, h: number, seg = 12) => new THREE.CylinderGeometry(r0, r1, h, seg);
export const bx = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);

/** E-Scooter: Trittbrett, zwei Räder, Lenkstange mit Lenker (vorn = +z), Lichtleiste unter dem Brett */
export function scooterKit(k: Kit, m: THREE.Matrix4) {
  const add = (mat: Mat, g: THREE.BufferGeometry) => k[mat].push(g.applyMatrix4(m));
  add('dark', bx(0.15, 0.045, 0.62).translate(0, 0.1, 0));
  add('cool', bx(0.12, 0.01, 0.5).translate(0, 0.072, 0));
  for (const z of [-0.33, 0.33]) add('dark', cyl(0.1, 0.1, 0.05, 14).rotateZ(Math.PI / 2).translate(0, 0.1, z));
  add('metal', cyl(0.018, 0.018, 1.0, 8).rotateX(-0.18).translate(0, 0.6, 0.42));
  add('metal', cyl(0.016, 0.016, 0.46, 8).rotateZ(Math.PI / 2).translate(0, 1.08, 0.5));
  add('dark', cyl(0.022, 0.022, 0.1, 8).rotateZ(Math.PI / 2).translate(0.2, 1.08, 0.5));
  add('dark', cyl(0.022, 0.022, 0.1, 8).rotateZ(Math.PI / 2).translate(-0.2, 1.08, 0.5));
  add('white', bx(0.05, 0.03, 0.02).translate(0, 0.98, 0.54));
}

export function merged(kit: Kit, mats: Record<Mat, THREE.Material>, group: THREE.Group, shadows = true) {
  for (const key of Object.keys(kit) as Mat[]) {
    if (!kit[key].length) continue;
    const g = mergeGeometries(kit[key].map((x) => (x.index ? x.toNonIndexed() : x)).map((x) => { for (const n of Object.keys(x.attributes)) if (!['position', 'normal', 'uv'].includes(n)) x.deleteAttribute(n); return x; }), false);
    if (!g) continue;
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, mats[key]);
    mesh.castShadow = shadows && key !== 'cool' && key !== 'warm';
    mesh.receiveShadow = true;
    mesh.name = `street-${key}`;
    group.add(mesh);
  }
}

/** Plätze für Möbel und Pflanzen entlang der Straßen */
export interface Slot { x: number; z: number; face: number; s: number; side: number; info: StreetInfo; }
function slotAt(info: StreetInfo, s: number, side: number, u: number): Slot {
  const f = frame(info.st.pts, s, info.len);
  return { x: f.x + f.nx * u * side, z: f.z + f.nz * u * side, face: Math.atan2(-f.nx * side, -f.nz * side), s, side, info };
}
const nearSpot = (x: number, z: number, r: number) => Object.values(SPOTS).some((sp) => Math.hypot(sp.x - x, sp.z - z) < r);
const busy = (info: StreetInfo, s: number, side: number, r: number) =>
  s < 8 || s > info.len - 8 || info.cross.some((c) => Math.abs(c - s) < r) || info.joins.some((j) => j.side === side && Math.abs(j.at - s) < j.w / 2 + r);

/** Bäume im Pflanzstreifen der Alleen (trees.ts) */
export const BLVD_TREES: { x: number; z: number }[] = (() => {
  const out: { x: number; z: number }[] = [];
  for (const info of STREET_INFO) {
    if (info.st.kind !== 'blvd') continue;
    const u = (PROFILE.blvd.bike + PROFILE.blvd.green) / 2;
    for (const side of [1, -1]) for (let s = 10; s < info.len - 8; s += 13) {
      if (busy(info, s, side, 5)) continue;
      const sl = slotAt(info, s, side, u);
      if (!nearSpot(sl.x, sl.z, 5)) out.push({ x: sl.x, z: sl.z });
    }
  }
  return out;
})();

/** Pflanzflächen (flowers.ts, trees.ts): Streifen zwischen den Bäumen, als Punkte mit Querrichtung */
export function bedPoints(step: number): { x: number; z: number; nx: number; nz: number; w: number; s: number }[] {
  const out: { x: number; z: number; nx: number; nz: number; w: number; s: number }[] = [];
  for (const info of STREET_INFO) {
    if (info.st.kind !== 'blvd') continue;
    const P = PROFILE.blvd, u = (P.bike + P.green) / 2, w = P.green - P.bike - 0.4;
    for (const side of [1, -1]) for (let s = 0.4; s < info.len - 0.4; s += step) {
      if (modeAt(info, s, side) !== 'normal' || modeAt(info, s + step * 0.5, side) !== 'normal' || modeAt(info, s - step * 0.5, side) !== 'normal') continue;
      const f = frame(info.st.pts, s, info.len);
      out.push({ x: f.x + f.nx * u * side, z: f.z + f.nz * u * side, nx: f.nx, nz: f.nz, w, s });
    }
  }
  return out;
}

/** Fahrspuren für Schwebeautos: Mittellinien der Fahrstreifen (rechts fahren), Höhe über Grund kommt in traffic.ts dazu */
export function roadLanes(): { pts: V2[]; info: StreetInfo; dir: 1 | -1 }[] {
  const out: { pts: V2[]; info: StreetInfo; dir: 1 | -1 }[] = [];
  for (const info of STREET_INFO) {
    if (!info.st.traffic) continue;
    for (const dir of [1, -1] as const) {
      const pts: V2[] = [];
      for (let s = 0; s <= info.len + 0.01; s += 3) { const sl = slotAt(info, Math.min(s, info.len), dir, 1.65); pts.push([sl.x, sl.z]); }
      out.push({ pts: dir > 0 ? pts : pts.reverse(), info, dir });
    }
  }
  return out;
}

/** Runde für Scooter: rechts auf der Scooter-Spur hin, am Ende wenden, zurück, über die Straßenenden hinaus */
export function scooterLoop(info: StreetInfo): V2[] {
  const u = (PROFILE.blvd.curb + PROFILE.blvd.bike) / 2;
  const pts: V2[] = [];
  const ext = (s: number, side: number) => {
    const f = frame(info.st.pts, Math.max(0, Math.min(info.len, s)), info.len);
    const over = s < 0 ? s : s > info.len ? s - info.len : 0;
    return [f.x + f.dx * over + f.nx * u * side, f.z + f.dz * over + f.nz * u * side] as V2;
  };
  for (let s = -4; s <= info.len + 4; s += 6) pts.push(ext(s, 1));
  pts.push(ext(info.len + 7, 0));
  for (let s = info.len + 4; s >= -4; s -= 6) pts.push(ext(s, -1));
  pts.push(ext(-7, 0));
  return pts;
}

/** Gehsteig-Strecke (Mitte des Gehsteigs) für Spaziergänger und Roboter */
export function sidewalk(info: StreetInfo, side: number): V2[] {
  const P = PROFILE[info.st.kind], u = info.st.kind === 'blvd' ? (P.green + P.walk) / 2 + 0.3 : (P.curb + P.walk) / 2;
  const pts: V2[] = [];
  for (let s = 1; s <= info.len - 1; s += 5) { const sl = slotAt(info, s, side, u); pts.push([sl.x, sl.z]); }
  return pts;
}

export interface Streets { group: THREE.Group; colliders: { x: number; z: number; r: number }[]; update(dt: number, cam: THREE.Vector3): void; }

export function createStreets(): Streets {
  const group = new THREE.Group();
  group.name = 'streets';
  for (const info of STREET_INFO) {
    const mesh = new THREE.Mesh(ribbon(info), streetMaterial(info));
    mesh.receiveShadow = true;
    mesh.name = `street-${info.st.id}`;
    group.add(mesh);
  }
  const mats = furnitureMaterials();
  const kit = newKit();
  const colliders: { x: number; z: number; r: number }[] = [];
  const mtx = (x: number, z: number, face: number, dy = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, ground(x, z) + dy, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), face), new THREE.Vector3(1, 1, 1));
  const put = (mat: Mat, g: THREE.BufferGeometry, m: THREE.Matrix4) => kit[mat].push(g.applyMatrix4(m));
  const bench = (sl: Slot) => {
    const m = mtx(sl.x, sl.z, sl.face, 0.03);
    put('white', slab(2.0, 0.58, 0.38, 0.24, 0, 0.1), m.clone());
    put('wood', slab(1.94, 0.5, 0.06, 0.2, 0.38, 0.02), m.clone());
    put('wood', bx(1.9, 0.42, 0.06).translate(0, 0.66, -0.25).applyMatrix4(new THREE.Matrix4().makeRotationX(-0.12)), m.clone());
    put('cool', bx(1.7, 0.015, 0.02).translate(0, 0.03, 0.27), m.clone());
    colliders.push({ x: sl.x, z: sl.z, r: 0.9 });
  };
  const bin = (x: number, z: number, face: number) => {
    const m = mtx(x, z, face, 0.03);
    put('dark', cyl(0.24, 0.22, 0.9, 16).translate(0, 0.45, 0), m.clone());
    put('metal', cyl(0.26, 0.26, 0.06, 16).translate(0, 0.92, 0), m.clone());
    put('cool', cyl(0.245, 0.245, 0.02, 16).translate(0, 0.75, 0), m.clone());
    colliders.push({ x, z, r: 0.35 });
  };
  const stele = (sl: Slot) => {
    const m = mtx(sl.x, sl.z, sl.face, 0.03);
    put('white', slab(0.62, 0.22, 2.2, 0.08, 0, 0.03), m.clone());
    put('cool', bx(0.5, 1.2, 0.01).translate(0, 1.35, 0.115), m.clone());
    put('cool', bx(0.5, 1.2, 0.01).translate(0, 1.35, -0.115), m.clone());
    colliders.push({ x: sl.x, z: sl.z, r: 0.45 });
  };
  const dock = (sl: Slot, n: number) => {
    // Scooter-Station: flache Ladeschiene, Scooter quer dazu
    const m = mtx(sl.x, sl.z, sl.face, 0.03);
    const len = n * 0.7 + 0.4;
    put('white', slab(len, 0.3, 0.12, 0.1, 0, 0.03), m.clone());
    put('cool', bx(len - 0.2, 0.012, 0.02).translate(0, 0.125, 0.13), m.clone());
    for (let i = 0; i < n; i++) scooterKit(kit, m.clone().multiply(new THREE.Matrix4().makeTranslation(-len / 2 + 0.55 + i * 0.7, 0.02, 0.55).multiply(new THREE.Matrix4().makeRotationY(Math.PI)).multiply(new THREE.Matrix4().makeRotationZ(0.1))));
    colliders.push({ x: sl.x, z: sl.z, r: len / 2 });
  };
  const bollard = (x: number, z: number) => {
    const m = mtx(x, z, 0, 0.02);
    put('white', cyl(0.11, 0.13, 0.9, 14).translate(0, 0.45, 0), m.clone());
    put('cool', cyl(0.115, 0.115, 0.05, 14).translate(0, 0.78, 0), m.clone());
  };
  for (const info of STREET_INFO) {
    const P = PROFILE[info.st.kind];
    if (info.st.kind === 'blvd') {
      // Möbel am äußeren Gehsteigrand (Rücken zum Rasen), abwechselnd Bank + Mülleimer, Scooter-Station, Info-Stele
      for (const side of [1, -1]) {
        let k = side > 0 ? 0 : 1;
        for (let s = 16; s < info.len - 10; s += 19, k++) {
          if (busy(info, s, side, 6)) continue;
          const sl = slotAt(info, s, side, P.walk - 0.75);
          if (nearSpot(sl.x, sl.z, 4)) continue;
          const kind = k % 4;
          if (kind === 0 || kind === 2) { bench(sl); const b = slotAt(info, s + 1.6, side, P.walk - 0.6); bin(b.x, b.z, b.face); }
          else if (kind === 1) dock(slotAt(info, s, side, P.walk - 0.7), 3 + (k % 2));
          else stele(slotAt(info, s, side, P.walk - 0.6));
        }
      }
      // Poller an den Straßenenden (dort heben die Schwebeautos ab)
      for (const s of [0.6, info.len - 0.6]) for (let u = -P.road + 0.5; u <= P.road - 0.4; u += 1.3) { const sl = slotAt(info, s, 1, u); bollard(sl.x, sl.z); }
      // Info-Stelen an den Zebrastreifen
      for (const c of info.cross) for (const side of [1, -1]) { const sl = slotAt(info, c + 3.4, side, P.green + 0.5); stele(sl); }
    } else {
      // Wohnstraße: Mülleimer und ein paar Scooter vor den Häusern
      for (let s = 14, k = 0; s < info.len - 6; s += 24, k++) {
        const side = k % 2 ? 1 : -1;
        const sl = slotAt(info, s, side, P.walk - 0.55);
        if (nearSpot(sl.x, sl.z, 4)) continue;
        if (k % 3 === 1) dock(sl, 2); else bin(sl.x, sl.z, sl.face);
      }
    }
  }
  merged(kit, mats, group);

  // Lieferroboter: kleine weiße Kästen auf sechs Rädern, fahren auf den Gehsteigen hin und her
  const robots: { obj: THREE.Group; pts: V2[]; i: number; dir: number; speed: number; wheels: THREE.Object3D[] }[] = [];
  {
    const body = slab(0.62, 0.78, 0.5, 0.12, 0.14, 0.05);
    const lid = slab(0.56, 0.72, 0.06, 0.1, 0.64, 0.02);
    const eyes = new THREE.BoxGeometry(0.4, 0.06, 0.01).translate(0, 0.5, 0.39);
    const flag = cyl(0.008, 0.008, 1.0, 6).translate(-0.22, 1.1, -0.3);
    const pennant = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.22, 1.58, -0.3), new THREE.Vector3(-0.22, 1.4, -0.3), new THREE.Vector3(-0.02, 1.5, -0.3)]); pennant.computeVertexNormals();
    const wheel = cyl(0.09, 0.09, 0.06, 12).rotateZ(Math.PI / 2);
    const routes: { info: StreetInfo; side: number }[] = [];
    for (const info of STREET_INFO) for (const side of [1, -1]) routes.push({ info, side });
    routes.slice(0, 5).forEach((r, i) => {
      const pts = sidewalk(r.info, r.side);
      const g = new THREE.Group();
      const m1 = new THREE.Mesh(body, mats.white), m2 = new THREE.Mesh(lid, mats.dark), m3 = new THREE.Mesh(eyes, mats.cool), m4 = new THREE.Mesh(flag, mats.metal);
      const m5 = new THREE.Mesh(pennant, new THREE.MeshStandardMaterial({ color: 0xe8743a, side: THREE.DoubleSide }));
      for (const m of [m1, m2, m4]) { m.castShadow = true; m.receiveShadow = true; }
      g.add(m1, m2, m3, m4, m5);
      const wheels: THREE.Object3D[] = [];
      for (const x of [-0.33, 0.33]) for (const z of [-0.27, 0, 0.27]) { const w = new THREE.Mesh(wheel, mats.dark); w.position.set(x, 0.09, z); g.add(w); wheels.push(w); }
      group.add(g);
      robots.push({ obj: g, pts, i: Math.floor(pts.length * ((i * 0.37) % 1)), dir: i % 2 ? 1 : -1, speed: 1.1 + (i % 3) * 0.15, wheels });
      const p = pts[robots[robots.length - 1]!.i]!;
      g.position.set(p[0], ground(p[0], p[1]) + 0.03, p[1]);
    });
  }
  return {
    group, colliders,
    update(dt, cam) {
      for (const r of robots) {
        const d2 = (r.obj.position.x - cam.x) ** 2 + (r.obj.position.z - cam.z) ** 2;
        if (d2 > 140 * 140) continue;
        // vor dem Spieler stehen bleiben
        const nx = r.pts[r.i]!;
        const tx = nx[0] - r.obj.position.x, tz = nx[1] - r.obj.position.z, d = Math.hypot(tx, tz);
        const ahead = (cam.x - r.obj.position.x) * tx + (cam.z - r.obj.position.z) * tz;
        const blocked = d2 < 2.2 * 2.2 && ahead > 0;
        if (d < 0.3) {
          r.i += r.dir;
          if (r.i < 0 || r.i >= r.pts.length) { r.dir *= -1; r.i += r.dir * 2; }
          continue;
        }
        const want = Math.atan2(tx, tz);
        let da = want - r.obj.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da));
        r.obj.rotation.y += da * Math.min(1, dt * 3);
        const v = blocked ? 0 : r.speed * Math.max(0.2, Math.cos(da));
        r.obj.position.x += Math.sin(r.obj.rotation.y) * v * dt;
        r.obj.position.z += Math.cos(r.obj.rotation.y) * v * dt;
        r.obj.position.y = ground(r.obj.position.x, r.obj.position.z) + 0.03;
        for (const w of r.wheels) w.rotation.x += (v * dt) / 0.09;
      }
    },
  };
}
