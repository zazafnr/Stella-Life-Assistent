// Gebäude in „Haven, 2126“: futuristisch wie im Zielbild – geschwungene weiße Terrassenbauten mit Lichtbändern und hängenden Pflanzen,
// Glastürme (gedreht, gestuft, mit Himmelsgärten, Nadeln), Skyport mit weißem Flügeldach, Leuchttafeln.
// Prozedural aus dem Grundriss (layout.ts); je Material und 120-m-Kachel zusammengeführt (wenige Draw-Calls, Culling für Kamera und Schatten).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BUILDINGS, SPOTS, type Building } from './layout';
import { STREET_TREES } from './trees';
import { waveNormals } from './water';
import { ground } from './terrain';
import { type Parts, type Part, emptyParts, makeMaterials, rng, seedOf, terrace, tower, slab, ring, box, bush, smallTree, holoTexture, place, tint } from './arch';

function signTexture(text: string, color: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(12,14,18,0.92)'; g.beginPath(); g.roundRect(8, 8, 1008, 240, 120); g.fill();
  g.strokeStyle = color; g.lineWidth = 10; g.stroke();
  g.fillStyle = '#ffffff';
  g.font = '600 118px Geist, ui-sans-serif, system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 512, 136, 900);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/** Skyport: weißes, flügelartiges Schalendach über Glashalle, Landeplattform mit Leuchtring */
function skyport(parts: Parts, b: Building, rnd: () => number) {
  parts.white.push(slab(b.w + 2, b.d + 2, 0.8, 3, 0, 0.3));
  parts.glass.push(slab(b.w - 4, b.d - 3, b.h - 3.5, 4, 0.8, 0.02));
  // Schale: abgeflachte Halbkugel, länglich
  const shell = new THREE.SphereGeometry(1, 48, 16, 0, Math.PI * 2, 0, Math.PI * 0.32);
  shell.scale(b.w * 0.72, b.h * 0.45, b.d * 1.25); shell.translate(0, b.h - 4.2, 0);
  parts.white.push(shell);
  const under = new THREE.SphereGeometry(1, 48, 16, 0, Math.PI * 2, 0, Math.PI * 0.32);
  under.scale(b.w * 0.71, b.h * 0.44, b.d * 1.24); under.translate(0, b.h - 4.25, 0); under.scale(1, 1, 1);
  const idx = under.index!; const arr = idx.array as Uint16Array | Uint32Array;
  for (let i = 0; i < arr.length; i += 3) { const t = arr[i]!; arr[i] = arr[i + 2]!; arr[i + 2] = t; }
  parts.wood.push(under);
  const edge = new THREE.TorusGeometry(1, 0.012, 6, 64); edge.rotateX(Math.PI / 2); edge.scale(b.w * 0.72 * Math.sin(Math.PI * 0.32), 1, b.d * 1.25 * Math.sin(Math.PI * 0.32));
  edge.translate(0, b.h - 4.2 + b.h * 0.45 * Math.cos(Math.PI * 0.32), 0); parts.cool.push(edge);
  for (let i = 0; i < 6; i++) { const x = -b.w * 0.4 + (i * b.w * 0.8) / 5; parts.metal.push(box(0.5, b.h - 4, 0.5, x, 0.8, b.d / 2 - 1)); parts.metal.push(box(0.5, b.h - 4, 0.5, x, 0.8, -b.d / 2 + 1)); }
  // Landeplattform auf dem Dach (Leuchtring)
  const pad = new THREE.CylinderGeometry(6, 6.4, 0.4, 40); pad.translate(b.w * 0.25, b.h + 0.8, 0); parts.white.push(pad);
  parts.cool.push(ring(10.6, 10.6, 5.3, 0.25, 0.05, b.h + 1.0).translate(b.w * 0.25, 0, 0));
  for (let i = 0; i < 4; i++) bush(parts, -b.w * 0.35 + i * 3, 0.8, b.d / 2 + 1.5, 0.8, rnd);
}

function kiosk(parts: Parts, b: Building, rnd: () => number) {
  const g = new THREE.CylinderGeometry(b.w / 2, b.w / 2, 2.6, 32); g.translate(0, 1.3, 0); parts.glass.push(g);
  const roof = new THREE.CylinderGeometry(b.w / 2 + 1.6, b.w / 2 + 0.5, 0.5, 40); roof.translate(0, 2.85, 0); parts.white.push(roof);
  const lr = new THREE.TorusGeometry(b.w / 2 + 1.0, 0.05, 6, 48); lr.rotateX(Math.PI / 2); lr.translate(0, 2.58, 0); parts.warm.push(lr);
  parts.leaf.push(tint(new THREE.CylinderGeometry(b.w / 2 + 1.2, b.w / 2 + 1.2, 0.2, 32).translate(0, 3.15, 0), 0x4f7d39, 0.05, rnd));
  for (let i = 0; i < 6; i++) bush(parts, (rnd() - 0.5) * b.w, 3.2, (rnd() - 0.5) * b.w, 0.55, rnd);
}

/** Wohnhaus: zwei versetzte, abgerundete Volumen, Glas, Gründach, Garten */
function house(parts: Parts, b: Building, rnd: () => number) {
  terrace(parts, { w: b.w, d: b.d, h: b.h, fh: 3.4, round: 2.6, setback: 1.6, greenery: 0.8, light: 'warm' }, rnd);
  parts.wood.push(box(1.6, 2.4, 0.15, 0, 0, b.d / 2 - 0.85)); // Haustür (hinter der Kante)
  for (let i = 0; i < 9; i++) bush(parts, -b.w / 2 - 3 + (i * (b.w + 6)) / 8, 0, b.d / 2 + 6.5, 0.7, rnd);
  smallTree(parts, b.w / 2 + 3, 0, b.d / 2 + 4, 4.5, rnd);
}

const HOLO: { lines: [string, string]; hue: number }[] = [
  { lines: ['HAVEN AIR', 'Skyport · every 4 min'], hue: 195 },
  { lines: ['Bloom Week', 'Rooftop gardens open'], hue: 320 },
  { lines: ['Riverside', 'Night market · Fri'], hue: 265 },
  { lines: ['Clear Skies', '0 % emissions since 2091'], hue: 160 },
];

export function createBuildings(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'buildings';
  const mats = makeMaterials();
  const all = new Map<string, THREE.BufferGeometry[]>();
  let holoN = 0;
  for (const b of BUILDINGS) {
    const parts = emptyParts();
    const rnd = rng(seedOf(b.id));
    let fh = 3.8;
    let signY = 3.8 - 0.3;
    let signZ = b.d / 2 + 0.3;
    switch (b.kind) {
      case 'tower': {
        const style = (b.style ?? Math.floor(rnd() * 4)) as 0 | 1 | 2 | 3;
        const top = tower(parts, { w: b.w, d: b.d, h: b.h, style, detail: 1, light: rnd() < 0.5 ? 'cool' : 'warm', glass: seedOf(b.id) % 3 === 0 ? 'glass2' : 'glass' }, rnd);
        fh = 3.6;
        // Podium mit Terrasse, damit der Turm unten belebt wirkt
        if (b.w >= 16) terrace(parts, { w: b.w + 8, d: b.d + 8, h: 4, fh: 4, round: 4, greenery: 0.6, shopFront: true, roofTrees: false }, rnd);
        // Leuchttafel an manchen Türmen
        if (rnd() < 0.6 && top > 40) {
          const h = HOLO[holoN++ % HOLO.length]!;
          const mat = new THREE.MeshBasicMaterial({ map: holoTexture(h.lines, h.hue), toneMapped: false, color: new THREE.Color(1.4, 1.4, 1.4) });
          const pl = new THREE.Mesh(new THREE.PlaneGeometry(8, 16), mat);
          pl.position.set(0, 20 + rnd() * 14, b.d / 2 + 0.8);
          const frame = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 16.5), mats.metal); frame.position.copy(pl.position); frame.position.z -= 0.05; frame.rotation.y = Math.PI;
          const holder = new THREE.Object3D(); holder.position.set(b.x, ground(b.x, b.z), b.z); holder.rotation.y = b.rot + (rnd() < 0.5 ? 0 : Math.PI);
          holder.add(pl, frame); group.add(holder);
        }
        break;
      }
      case 'shop': case 'cafe': {
        terrace(parts, { w: b.w, d: b.d, h: Math.max(b.h * 2.2, 15), fh: 3.8, round: Math.min(b.w, b.d) * 0.3, setback: 1.1, greenery: 0.75, shopFront: true, open: !!b.open }, rnd);
        if (b.kind === 'cafe') {
          for (let i = 0; i < 3; i++) {
            const x = -b.w / 2 + 2.5 + i * ((b.w - 5) / 2), z = b.d / 2 + 5.5;
            parts.metal.push(box(0.06, 2.3, 0.06, x, 0, z));
            const um = new THREE.CylinderGeometry(1.7, 1.7, 0.08, 24); um.translate(x, 2.4, z); parts.white.push(um);
            const lr = new THREE.TorusGeometry(1.7, 0.03, 4, 32); lr.rotateX(Math.PI / 2); lr.translate(x, 2.36, z); parts.warm.push(lr);
            const tbl = new THREE.CylinderGeometry(0.45, 0.45, 0.05, 20); tbl.translate(x, 0.74, z); parts.wood.push(tbl);
            parts.dark.push(box(0.05, 0.72, 0.05, x, 0, z));
            // zwei Stühle (weiße Schale, Metallbein) für die Gäste
            for (const sx of [-0.85, 0.85]) {
              parts.white.push(box(0.46, 0.06, 0.46, x + sx, 0.44, z), box(0.06, 0.45, 0.46, x + sx + Math.sign(sx) * 0.22, 0.47, z));
              parts.metal.push(box(0.05, 0.44, 0.05, x + sx, 0, z));
            }
          }
        }
        break;
      }
      case 'house': house(parts, b, rnd); fh = 3.4; signY = 3.1; break;
      case 'office': {
        terrace(parts, { w: b.w, d: b.d, h: b.h, fh: 3.8, round: Math.min(b.w, b.d) * 0.4, setback: 1.4, greenery: 0.7, shopFront: true, light: 'cool' }, rnd);
        break;
      }
      case 'school': case 'library': case 'hall': case 'workshop': {
        terrace(parts, { w: b.w, d: b.d, h: b.h, fh: 4.2, round: b.kind === 'library' ? b.d * 0.45 : 4, setback: 1.6, greenery: 0.8, shopFront: true }, rnd);
        fh = 4.2; signY = 4.2 - 0.3;
        for (let i = 0; i < 4; i++) parts.white.push(box(12 - i * 0.6, 0.16, 0.45, 0, i * 0.16 - 0.3, b.d / 2 + 2.6 - i * 0.45));
        break;
      }
      case 'station': skyport(parts, b, rnd); signY = 2.4; signZ = b.d / 2 + 1.1; break;
      case 'kiosk': kiosk(parts, b, rnd); signY = 2.3; signZ = b.w / 2 + 0.05; break;
    }
    const y = ground(b.x, b.z) - 0.05;
    const m = new THREE.Matrix4().compose(new THREE.Vector3(b.x, y, b.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), b.rot), new THREE.Vector3(1, 1, 1));
    place(all, parts, m, y, fh);
    if (b.sign) {
      const tex = signTexture(b.sign, b.color ?? '#f4f1ea');
      const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.9 });
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(b.w * 0.75, b.sign.length * 0.6 + 1.6), 0.8), mat);
      plane.position.set(0, signY, signZ);
      const holder = new THREE.Object3D();
      holder.position.set(b.x, y, b.z); holder.rotation.y = b.rot;
      holder.add(plane);
      group.add(holder);
    }
  }
  // Pflanzringe der Straßenbäume
  for (const t of STREET_TREES) {
    const parts = emptyParts();
    const rr = new THREE.CylinderGeometry(1.9, 2.0, 0.55, 28, 1, true); rr.translate(0, 0.27, 0); parts.white.push(rr);
    const top = new THREE.TorusGeometry(1.95, 0.12, 6, 28); top.rotateX(Math.PI / 2); top.translate(0, 0.55, 0); parts.white.push(top);
    const soil = new THREE.CylinderGeometry(1.85, 1.85, 0.4, 24); soil.translate(0, 0.25, 0); parts.dark.push(soil);
    const lr = new THREE.TorusGeometry(2.02, 0.025, 4, 32); lr.rotateX(Math.PI / 2); lr.translate(0, 0.08, 0); parts.cool.push(lr);
    const rnd = rng(Math.round(t.x * 31 + t.z * 7));
    for (let i = 0; i < 5; i++) { const a = rnd() * Math.PI * 2; bush(parts, Math.cos(a) * 1.2, 0.4, Math.sin(a) * 1.2, 0.45, rnd); }
    const y = ground(t.x, t.z) - 0.02;
    place(all, parts, new THREE.Matrix4().makeTranslation(t.x, y, t.z), y, 3.8);
  }
  group.add(fountain(FOUNTAIN.x, FOUNTAIN.z, FOUNTAIN.r, mats));
  for (const c of CHANNELS) group.add(channel(c, mats));
  // moderne Bänke (weißer Sockel, Holzauflage, Lichtleiste darunter)
  {
    const all2 = new Map<string, THREE.BufferGeometry[]>();
    for (const b of BENCHES) {
      const parts = emptyParts();
      parts.white.push(slab(2.4, 0.62, 0.38, 0.28, 0, 0.12));
      parts.wood.push(slab(2.32, 0.54, 0.06, 0.24, 0.38, 0.02));
      parts.cool.push(ring(2.0, 0.4, 0.18, 0.03, 0.02, 0.02));
      const y = ground(b.x, b.z);
      place(all2, parts, new THREE.Matrix4().compose(new THREE.Vector3(b.x, y, b.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), b.face), new THREE.Vector3(1, 1, 1)), y, 3.8, 1e6);
    }
    addMerged(group, all2, mats, true);
  }
  addMerged(group, all, mats, true);
  return group;
}

/** Brunnen an der Skyport Plaza: rundes Becken mit weißem Rand, Lichtring, spiegelndem Wasser und Fontänen */
export const FOUNTAIN = { x: 103, z: -3, r: 5 };

/** Bänke an der Market Street, zwischen den Baumreihen und den Läden, Blick zur Mitte (face: 0 = Blick nach +z) */
export const BENCHES: { x: number; z: number; face: number }[] = (() => {
  const out: { x: number; z: number; face: number }[] = [];
  for (let x = -68; x <= 60; x += 16) for (const [z, face] of [[-50.5, 0], [-29.5, Math.PI]] as const) {
    if (Object.values(SPOTS).some((s) => Math.hypot(s.x - x, s.z - z) < 5)) continue;
    out.push({ x, z, face });
  }
  return out;
})();

/** Wasserbecken längs in der Mitte der Market Street (Lücke am Market Square, wo eine Szene spielt) */
export const CHANNELS = [{ x0: -62, x1: -22, z: -40, w: 2.2 }, { x0: 4, x1: 62, z: -40, w: 2.2 }];
function channel(c: { x0: number; x1: number; z: number; w: number }, mats: Record<Part, THREE.Material>): THREE.Group {
  const g = new THREE.Group(); g.name = 'channel';
  const len = c.x1 - c.x0, cx = (c.x0 + c.x1) / 2;
  const y = ground(cx, c.z);
  const parts = emptyParts();
  parts.white.push(ring(len + 0.7, c.w + 0.7, 0.6, 0.35, 0.32, -0.05));          // Steinrand
  parts.cool.push(ring(len + 0.74, c.w + 0.74, 0.62, 0.03, 0.03, 0.02));         // Lichtleiste unten am Rand
  const all = new Map<string, THREE.BufferGeometry[]>();
  place(all, parts, new THREE.Matrix4().makeTranslation(cx, y, c.z), y, 3.8, 1e6);
  addMerged(g, all, mats, true);
  const ripples = waveNormals(256); ripples.wrapS = ripples.wrapT = THREE.RepeatWrapping; ripples.repeat.set(len / 3, c.w / 3);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(len, c.w), new THREE.MeshPhysicalMaterial({ color: 0x14465e, roughness: 0.06, metalness: 0.1, envMapIntensity: 1.4, clearcoat: 1, clearcoatRoughness: 0.03, normalMap: ripples, normalScale: new THREE.Vector2(0.25, 0.25) }));
  water.rotation.x = -Math.PI / 2; water.position.set(cx, y + 0.2, c.z); water.receiveShadow = true;
  water.onBeforeRender = () => { const t = performance.now() / 1000; ripples.offset.set(t * 0.04, t * 0.02); };
  g.add(water);
  return g;
}
function fountain(x: number, z: number, r: number, mats: Record<Part, THREE.Material>): THREE.Group {
  const g = new THREE.Group(); g.name = 'fountain';
  const y = ground(x, z);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.32, 12, 64), mats.white); rim.rotation.x = Math.PI / 2; rim.position.set(x, y + 0.35, z); rim.castShadow = true; rim.receiveShadow = true;
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.4, 64, 1, true), mats.white); wall.position.set(x, y + 0.15, z);
  const glow = new THREE.Mesh(new THREE.TorusGeometry(r + 0.33, 0.035, 6, 96), mats.cool); glow.rotation.x = Math.PI / 2; glow.position.set(x, y + 0.08, z);
  // bewegte Wasseroberfläche: Wellen-Normalen wie beim See, Textur wandert (siehe top.onBeforeRender)
  const ripples = waveNormals(256); ripples.repeat.set(2.5, 2.5);
  const water = new THREE.Mesh(new THREE.CircleGeometry(r - 0.05, 64), new THREE.MeshPhysicalMaterial({ color: 0x14465e, roughness: 0.06, metalness: 0.1, envMapIntensity: 1.4, clearcoat: 1, clearcoatRoughness: 0.03, normalMap: ripples, normalScale: new THREE.Vector2(0.35, 0.35) }));
  water.rotation.x = -Math.PI / 2; water.position.set(x, y + 0.42, z); water.receiveShadow = true;
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.9, 0.8, 32), mats.metal); core.position.set(x, y + 0.6, z);
  g.add(rim, wall, glow, water, core);
  // Wasserstrahl: halbtransparent, Struktur läuft nach oben, Ränder heller (Fresnel), Enden weich – additiv, damit es leuchtet
  const jetMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; varying float vRim; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.0);
      vec3 n = normalize(normalMatrix * normal); vRim = 1.0 - abs(dot(n, normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uTime; varying vec2 vUv; varying float vRim;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      void main(){
        float streak = n(vec2(vUv.x * 18.0, vUv.y * 7.0 - uTime * 3.2)) * 0.7 + n(vec2(vUv.x * 40.0, vUv.y * 15.0 - uTime * 5.0)) * 0.3;
        float ends = smoothstep(0.0, 0.12, vUv.y) * (1.0 - smoothstep(0.75, 1.0, vUv.y));
        float a = (0.18 + 0.5 * streak) * (0.45 + 0.8 * vRim) * ends;
        gl_FragColor = vec4(vec3(0.82, 0.93, 1.0) * a, a);
      }`,
  });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const j = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.14, 1.6 + (i % 2) * 0.8, 12, 1, true), jetMat);
    j.position.set(x + Math.cos(a) * r * 0.55, y + 1.2 + (i % 2) * 0.4, z + Math.sin(a) * r * 0.55);
    j.rotation.set(Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25);
    g.add(j);
  }
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.2, 2.6, 14, 1, true), jetMat); top.position.set(x, y + 2.3, z); g.add(top);
  top.onBeforeRender = () => { const t = performance.now() / 1000; jetMat.uniforms.uTime!.value = t; ripples.offset.set(t * 0.05, t * 0.035); }; // Gruppen bekommen kein onBeforeRender
  return g;
}

export function addMerged(group: THREE.Group, all: Map<string, THREE.BufferGeometry[]>, mats: Record<Part, THREE.Material>, shadows: boolean) {
  for (const [id, list] of all) {
    const k = id.split('|')[0] as Part;
    const merged = mergeGeometries(list, false);
    if (!merged) { console.warn('merge', id); continue; }
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, mats[k]);
    mesh.castShadow = shadows && !['warm', 'cool', 'rail'].includes(k);
    mesh.receiveShadow = k !== 'warm' && k !== 'cool';
    if (k === 'rail') mesh.renderOrder = 2;
    mesh.name = `buildings-${id}`;
    group.add(mesh);
  }
}
