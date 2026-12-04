// Blumen: Wildblumen in den Wiesen (wandern wie das Gras mit dem Spieler mit, Dichte aus der Naturkarte) und Beete
// (Pflanzstreifen der Alleen, Baumringe der Market Street, Vorgärten, Ränder der Fußwege) mit festen Plätzen.
// Eine Blume: Stiel (zwei gekreuzte Streifen), Blütenstern mit Mitte oder Ähre (Lavendel), alles in einem Zeichenbefehl.
import * as THREE from 'three';
import type { Fields } from './terrain';
import { fieldTextures, ground } from './terrain';
import { bedPoints, BLVD_TREES } from './streets';
import { STREET_TREES } from './trees';
import { PATHS, BUILDINGS, SPOTS, surfaceAt, LAKE } from './layout';
import { PLAZA_ITEMS, ISLAND_R } from './plazas';

/** Teile: 0 Stiel, 1 Blütenblatt, 2 Mitte, 3 Ähre */
function flowerGeometry(): THREE.InstancedBufferGeometry {
  const pos: number[] = [], part: number[] = [], idx: number[] = [];
  const v = (x: number, y: number, z: number, p: number) => { pos.push(x, y, z); part.push(p); return part.length - 1; };
  // Stiel: zwei gekreuzte Streifen bis Höhe 1
  for (const a of [0, Math.PI / 2]) {
    const c = Math.cos(a) * 0.5, s = Math.sin(a) * 0.5;
    const i0 = v(-c, 0, -s, 0), i1 = v(c, 0, s, 0), i2 = v(-c * 0.6, 1, -s * 0.6, 0), i3 = v(c * 0.6, 1, s * 0.6, 0);
    idx.push(i0, i1, i2, i1, i3, i2);
  }
  // Blütenstern: 6 Blätter als Rauten um die Mitte (Einheitsradius 1, leicht schalenförmig)
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2, w = 0.42;
    const c = v(0, 1, 0, 1);
    const l = v(Math.cos(a - w) * 0.55, 1.06, Math.sin(a - w) * 0.55, 1);
    const t = v(Math.cos(a), 1.16, Math.sin(a), 1);
    const r = v(Math.cos(a + w) * 0.55, 1.06, Math.sin(a + w) * 0.55, 1);
    idx.push(c, l, t, c, t, r);
  }
  // Mitte: kleine Kuppel
  {
    const top = v(0, 1.1, 0, 2);
    const ring: number[] = [];
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; ring.push(v(Math.cos(a) * 0.3, 1.04, Math.sin(a) * 0.3, 2)); }
    for (let k = 0; k < 6; k++) idx.push(top, ring[(k + 1) % 6]!, ring[k]!);
  }
  // Ähre: zwei gekreuzte Streifen im oberen Viertel (Lavendel, Salbei)
  for (const a of [0.4, 0.4 + Math.PI / 2]) {
    const c = Math.cos(a), s = Math.sin(a);
    const i0 = v(-c, 0.72, -s, 3), i1 = v(c, 0.72, s, 3), i2 = v(-c * 0.5, 1.12, -s * 0.5, 3), i3 = v(c * 0.5, 1.12, s * 0.5, 3);
    idx.push(i0, i1, i2, i1, i3, i2);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  return g;
}

/**
 * Arten (Index = Art-Nummer): Höhe (m), Blütenradius (m), Ähre?, Blütenfarbe, Mitte (linear).
 * 0–5 Wiese, 6–11 Beet.
 */
const SPECIES: { h: number; r: number; spike?: boolean; petal: [number, number, number]; heart: [number, number, number] }[] = [
  { h: 0.52, r: 0.065, petal: [0.86, 0.86, 0.82], heart: [0.85, 0.6, 0.05] },   // Margerite
  { h: 0.48, r: 0.045, petal: [0.95, 0.72, 0.02], heart: [0.9, 0.6, 0.02] },    // Butterblume
  { h: 0.6, r: 0.08, petal: [0.75, 0.05, 0.02], heart: [0.03, 0.02, 0.02] },  // Mohn
  { h: 0.55, r: 0.055, petal: [0.12, 0.22, 0.85], heart: [0.18, 0.1, 0.5] },    // Kornblume
  { h: 0.18, r: 0.032, petal: [0.75, 0.45, 0.6], heart: [0.8, 0.55, 0.7] },     // Wiesenklee
  { h: 0.66, r: 0.07, petal: [0.8, 0.78, 0.7], heart: [0.75, 0.72, 0.62] },      // Schafgarbe
  { h: 0.36, r: 0.045, petal: [0.8, 0.04, 0.05], heart: [0.15, 0.1, 0.02] },     // Tulpe rot
  { h: 0.34, r: 0.045, petal: [0.95, 0.7, 0.05], heart: [0.6, 0.4, 0.02] },      // Tulpe gelb
  { h: 0.48, r: 0.05, spike: true, petal: [0.3, 0.17, 0.6], heart: [0.3, 0.17, 0.6] }, // Lavendel
  { h: 0.3, r: 0.05, petal: [0.85, 0.12, 0.22], heart: [0.9, 0.85, 0.3] },     // Geranie
  { h: 0.28, r: 0.05, petal: [0.92, 0.42, 0.03], heart: [0.5, 0.2, 0.02] },     // Ringelblume
  { h: 0.34, r: 0.05, petal: [0.88, 0.88, 0.85], heart: [0.9, 0.75, 0.1] },     // weiße Kosmee
  { h: 0.05, r: 0.15, petal: [0.06, 0.15, 0.04], heart: [0.05, 0.13, 0.035] },   // Bodendecker (Blattrosette)
  { h: 0.09, r: 0.2, petal: [0.09, 0.2, 0.06], heart: [0.07, 0.17, 0.05] },      // Funkie / Frauenmantel
];

function material(mode: 'meadow' | 'bed', uniforms: Record<string, THREE.IUniform>): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.7, metalness: 0, envMapIntensity: 0.35 });
  const spec = SPECIES.map((s) => `vec4(${s.h.toFixed(3)}, ${s.r.toFixed(3)}, ${s.spike ? 1 : 0}.0, 0.0)`).join(',');
  const pet = SPECIES.map((s) => `vec3(${s.petal.map((x) => x.toFixed(3)).join(',')})`).join(',');
  const hrt = SPECIES.map((s) => `vec3(${s.heart.map((x) => x.toFixed(3)).join(',')})`).join(',');
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aOff; attribute float aPart;
        uniform float uTime, uSide; uniform vec3 uCam; uniform sampler2D uH, uE, uM; uniform vec4 uExt;
        varying vec3 vCol; varying float vPart;
        const vec4 SPEC[${SPECIES.length}] = vec4[](${spec});
        const vec3 PET[${SPECIES.length}] = vec3[](${pet});
        const vec3 HRT[${SPECIES.length}] = vec3[](${hrt});
        float fh(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }`)
      .replace('#include <begin_vertex>', mode === 'meadow' ? `
        vec2 o = aOff.xy;
        vec2 base = uCam.xz + mod(o - uCam.xz + uSide*0.5, uSide) - uSide*0.5;
        vec2 muv = (base - uExt.xy) / uExt.zw;
        vec4 eco = texture2D(uE, muv);
        float dist = length(base - uCam.xz);
        float fade = 1.0 - smoothstep(uSide*0.3, uSide*0.5, dist);
        float keep = step(aOff.z, eco.g * fade * 1.5) * step(0.6, texture2D(uM, muv).a); // nicht auf Pflaster
        // Arten wachsen in Flecken: je 4-m-Zelle zwei Arten, Klee im Rasen
        vec2 cell = floor(base / 4.0);
        float pickA = fh(cell), pickB = fh(cell + 7.1);
        int sp = int(floor((fract(aOff.w * 5.3) < 0.6 ? pickA : pickB) * 5.999));
        if (eco.r < 0.3) sp = fract(aOff.w * 9.7) < 0.55 ? 4 : 0; // im Rasen: Klee und Gänseblümchen
        float gy = texture2D(uH, muv).r;
        vec3 at = vec3(base.x, gy, base.y);
        float sc = mix(0.75, 1.2, fract(aOff.w * 3.7)) * keep * (eco.r < 0.3 ? 0.5 : mix(0.9, 1.25, eco.r));
        float rnd = aOff.w;` : `
        int sp = int(aOff.w);
        float rnd = fract(aOff.w);
        vec3 at = aOff.xyz;
        float sc = mix(0.8, 1.2, fract(rnd * 31.7 + at.x));`)
      .replace('#include <begin_vertex>', '')
      + '';
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'void main() {\n').replace('#include <project_vertex>', `
        vec4 S = SPEC[sp];
        float H = S.x * sc, R = S.y * sc * 1.0;
        vec3 p = position;
        vec3 q;
        if (aPart < 0.5) q = vec3(p.x * 0.005, p.y * H, p.z * 0.005) * step(0.1, S.x);
        else if (aPart < 2.5) q = vec3(p.x * R * (1.0 - S.z), H + (p.y - 1.0) * R * (S.x < 0.1 ? 2.6 : 0.8), p.z * R * (1.0 - S.z));
        else q = vec3(p.x * R * 0.5 * S.z, H * mix(1.0, p.y, S.z) + (p.y - 1.0) * H * 0.35 * S.z, p.z * R * 0.5 * S.z);
        // Blüte zur Seite geneigt (sonst sieht man flache Sterne nur von der Kante)
        if (aPart > 0.5 && aPart < 2.5) { float tl = mix(0.35, 0.8, fract(rnd * 23.0)); vec3 c0 = vec3(0.0, H, 0.0); vec3 d = q - c0; q = c0 + vec3(d.x, d.y * cos(tl) - d.z * sin(tl), d.y * sin(tl) + d.z * cos(tl)); }
        // Drehung, leichte Neigung, Wind
        float a = rnd * 6.2831;
        float ca = cos(a), sa = sin(a);
        q.xz = mat2(ca, -sa, sa, ca) * q.xz;
        float bend = q.y / max(H, 0.01);
        float gust = sin(at.x*0.08 + uTime*1.3) * 0.5 + sin(at.z*0.11 - uTime*0.9) * 0.5;
        q.x += bend * bend * (0.04 + 0.03*gust + sin(uTime*2.3 + rnd*40.0)*0.012) * H * 3.0;
        q.z += bend * bend * (fract(rnd*17.0) - 0.5) * 0.12 * H;
        vec3 transformed = at + q;
        vec4 mvPosition = viewMatrix * vec4(transformed, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        vPart = aPart;
        vec3 stem = vec3(0.07, 0.17, 0.04);
        vCol = aPart < 0.5 ? stem : aPart < 1.5 ? PET[sp] * mix(0.85, 1.1, fract(rnd*7.0)) : aPart < 2.5 ? HRT[sp] : PET[sp];
        if (S.x < 0.1) vCol *= mix(0.8, 1.15, fract(rnd * 13.0));
      `)
      .replace('#include <worldpos_vertex>', 'vec4 worldPosition = vec4(transformed, 1.0);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCol; varying float vPart;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vCol;')
      // Blüten leuchten im Gegenlicht etwas
      .replace('#include <opaque_fragment>', 'outgoingLight += vCol * (vPart > 0.5 ? 0.16 : 0.04);\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => `flowers-${mode}-v3`;
  return m;
}

export interface Flowers { group: THREE.Group; update(t: number, cam: THREE.Vector3): void; }

export function createFlowers(f: Fields, count: number, radius: number): Flowers {
  const group = new THREE.Group();
  group.name = 'flowers';
  const { hTex, eTex, mTex, ext } = fieldTextures(f);
  const uniforms = { uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uSide: { value: radius * 2 }, uH: { value: hTex }, uE: { value: eTex }, uM: { value: mTex }, uExt: { value: ext } };

  // Wiese: Fenster um den Spieler (wie das Gras)
  {
    const g = flowerGeometry();
    const offs = new Float32Array(count * 4);
    let seed = 7654321;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < count; i++) { offs[i * 4] = (rnd() - 0.5) * radius * 2; offs[i * 4 + 1] = (rnd() - 0.5) * radius * 2; offs[i * 4 + 2] = rnd(); offs[i * 4 + 3] = rnd(); }
    g.setAttribute('aOff', new THREE.InstancedBufferAttribute(offs, 4));
    g.instanceCount = count;
    const mesh = new THREE.Mesh(g, material('meadow', uniforms));
    mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.layers.set(1);
    mesh.name = 'flowers-meadow';
    group.add(mesh);
  }

  // Beete: feste Plätze
  {
    const list: number[] = [];
    let seed = 99;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const add = (x: number, y: number, z: number, sp: number) => list.push(x, y, z, sp + rnd() * 0.98);
    // Beet-Mischung je Ort: Drifts (Gruppen gleicher Art)
    const drift = (x: number, z: number, set: number[]) => set[Math.floor(((Math.sin(x * 0.37 + z * 0.23) + 1) / 2) * set.length * 0.999)]!;
    // Pflanzstreifen der Alleen (Mulch auf 11 cm), Abstand zu Bäumen
    for (const b of bedPoints(0.16)) {
      if (BLVD_TREES.some((t) => Math.hypot(t.x - b.x, t.z - b.z) < 0.6)) continue;
      for (let k = 0; k < 7; k++) {
        const u = (rnd() - 0.5) * b.w;
        const x = b.x + b.nx * u + (rnd() - 0.5) * 0.16, z = b.z + b.nz * u + (rnd() - 0.5) * 0.16;
        const leafy = k < 2;
        add(x, ground(x, z) + 0.1, z, leafy ? (rnd() < 0.5 ? 12 : 13) : drift(x, z, [6, 8, 9, 7, 11, 8, 10]));
      }
    }
    // Baumringe der Market Street (Erde auf 45 cm)
    for (const t of STREET_TREES) {
      for (let k = 0; k < 260; k++) {
        const a = rnd() * Math.PI * 2, r = 0.5 + Math.sqrt(rnd()) * 1.25;
        const x = t.x + Math.cos(a) * r, z = t.z + Math.sin(a) * r;
        add(x, ground(t.x, t.z) + 0.43, z, k % 3 === 0 ? 12 + (k % 2) : drift(x * 2, z * 2, [6, 7, 9, 11, 8]));
      }
    }
    // Plätze: Baum-Inseln (Erde auf 42 cm), Pflanzkübel (58 cm), Kübel bei den Liegestühlen (68 cm)
    for (const it of PLAZA_ITEMS) {
      const y0 = ground(it.x, it.z);
      if (it.kind === 'island') for (let k = 0; k < 300; k++) {
        const a = rnd() * Math.PI * 2, r = 0.45 + Math.sqrt(rnd()) * (ISLAND_R - 0.6);
        const x = it.x + Math.cos(a) * r, z = it.z + Math.sin(a) * r;
        add(x, y0 + 0.42, z, k % 4 === 0 ? 12 + (k % 2) : drift(x * 1.5 + it.seed, z * 1.5, [6, 7, 9, 10, 11, 8]));
      }
      if (it.kind === 'planter') for (let k = 0; k < 160; k++) {
        const a = (rnd() - 0.5) * 4.1, b = (rnd() - 0.5) * 1.0;
        const x = it.x + Math.cos(it.rot) * a + Math.sin(it.rot) * b, z = it.z - Math.sin(it.rot) * a + Math.cos(it.rot) * b;
        add(x, y0 + 0.58, z, k % 3 === 0 ? 12 + (k % 2) : drift(x, z, [8, 9, 11, 10]));
      }
      if (it.kind === 'lounge') for (let k = 0; k < 40; k++) {
        const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 0.36;
        const cx = it.x - Math.sin(it.rot) * 1.4, cz = it.z - Math.cos(it.rot) * 1.4;
        add(cx + Math.cos(a) * r, y0 + 0.68, cz + Math.sin(a) * r, k % 3 === 0 ? 13 : 9);
      }
    }
    // Vorgärten: Beet vor jedem Haus
    for (const b of BUILDINGS.filter((bb) => bb.kind === 'house')) {
      for (let k = 0; k < 420; k++) {
        const lx = (rnd() - 0.5) * (b.w - 1), lz = b.d / 2 + 1.0 + rnd() * 1.6;
        const x = b.x + Math.cos(b.rot) * lx + Math.sin(b.rot) * lz, z = b.z - Math.sin(b.rot) * lx + Math.cos(b.rot) * lz;
        if (surfaceAt(x, z).paved > 0.6 && Math.abs(lx) < 1.4) continue; // Weg zur Haustür frei
        add(x, ground(x, z), z, drift(x, z, [9, 8, 10, 11, 6]));
      }
    }
    // Blumenränder an Fußwegen (Abschnitte), nicht an Szenario-Plätzen
    for (const p of PATHS) {
      if (p.kind !== 'path' && p.kind !== 'gravel') continue;
      for (let i = 0; i < p.pts.length - 1; i++) {
        const [ax, az] = p.pts[i]!, [bx, bz] = p.pts[i + 1]!;
        const len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len;
        for (let t = 4 + rnd() * 10; t < len - 6; t += 18 + rnd() * 20) {
          const side = rnd() < 0.5 ? -1 : 1, seg = 5 + rnd() * 7;
          const set = p.kind === 'gravel' ? [0, 1, 5, 3] : [8, 9, 10, 11, 7];
          for (let k = 0; k < seg * 26; k++) {
            const s = t + rnd() * seg, u = p.w / 2 + 0.7 + rnd() * 0.9;
            const x = ax + dx * s - dz * u * side, z = az + dz * s + dx * u * side;
            if (surfaceAt(x, z).paved > 0.3 || Math.hypot((x - LAKE.x) / (LAKE.rx + 2), (z - LAKE.z) / (LAKE.rz + 2)) < 1) continue;
            if (Object.values(SPOTS).some((sp) => Math.hypot(sp.x - x, sp.z - z) < 2.5)) continue;
            add(x, ground(x, z), z, drift(x, z, set));
          }
        }
      }
    }
    const g = flowerGeometry();
    const n = list.length / 4;
    g.setAttribute('aOff', new THREE.InstancedBufferAttribute(new Float32Array(list), 4));
    g.instanceCount = n;
    const mesh = new THREE.Mesh(g, material('bed', uniforms));
    mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.castShadow = false; mesh.layers.set(1);
    mesh.name = 'flowers-bed';
    group.add(mesh);
  }
  return {
    group,
    update(t, cam) { uniforms.uTime.value = t; uniforms.uCam.value.copy(cam); },
  };
}
