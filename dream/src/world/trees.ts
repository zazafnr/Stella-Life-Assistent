// Bäume und Büsche mit ez-tree (MIT, prozedural): einige Varianten erzeugen, dann als InstancedMesh verteilen
// (Park, Alleen, Gärten, Campus, Waldrand, Beete). Laubfarbe je Art im Shader aus der Helligkeit des Blattbilds.
import * as THREE from 'three';
import { Tree } from '@dgreenheck/ez-tree';
import { surfaceAt, LAKE, BUILDINGS, OUTER, rotX, rotZ, BOUNDS, SPOTS, PATHS, PLAZAS, STARTS } from './layout';
import { ground } from './terrain';
import { BLVD_TREES, bedPoints } from './streets';
import { PLAZA_ITEMS } from './plazas';
import type { Collider } from '../engine/player';

/**
 * height: Zielhöhe in Metern (ez-tree-Vorlagen sind 45–90 m hoch und werden auf echte Größen gebracht).
 * leaf: Laubfarbe (sRGB), bark: Rindenart. bush: nur in der Nähe zeichnen.
 */
interface Variant { preset: string; seed: number; height: [number, number]; leaves?: number; leaf: number; bark?: 'birch' | 'oak' | 'pine' | 'willow'; bush?: boolean; }
const V = {
  oakL: 0, oakM: 1, ashM: 2, ashL: 3, birch: 4, pine: 5, birchL: 6, maple: 7, cherry: 8, pineL: 9,
  bushDeep: 10, bushLight: 11, juniper: 12, barberry: 13, rhodo: 14,
} as const;
const VARIANTS: Variant[] = [
  { preset: 'Oak Large', seed: 11, height: [15, 19], leaves: 0.7, leaf: 0x406826 },
  { preset: 'Oak Medium', seed: 23, height: [11, 15], leaf: 0x456e29 },
  { preset: 'Ash Medium', seed: 5, height: [13, 17], leaf: 0x4b7330 },
  { preset: 'Ash Large', seed: 41, height: [16, 21], leaves: 0.7, leaf: 0x3f6a2c },
  { preset: 'Aspen Medium', seed: 17, height: [12, 16], leaf: 0x5c8233, bark: 'birch' },
  { preset: 'Pine Medium', seed: 3, height: [16, 23], leaf: 0x2c4a2a },
  { preset: 'Aspen Large', seed: 29, height: [14, 19], leaves: 0.8, leaf: 0x648a36, bark: 'birch' },
  { preset: 'Ash Small', seed: 13, height: [6, 8.5], leaf: 0x7a2e2c },                // Blutahorn / Blutbuche
  { preset: 'Oak Small', seed: 31, height: [5.5, 7.5], leaf: 0xeab3c6, leaves: 1.3 }, // Zierkirsche in Blüte
  { preset: 'Pine Large', seed: 8, height: [20, 27], leaf: 0x2a472c },
  { preset: 'Bush 1', seed: 4, height: [1.1, 1.7], leaf: 0x355c27, bush: true },
  { preset: 'Bush 2', seed: 9, height: [0.9, 1.4], leaf: 0x5a8531, bush: true },
  { preset: 'Bush 3', seed: 2, height: [0.8, 1.3], leaf: 0x37604c, bush: true },     // Wacholder, blaugrün
  { preset: 'Bush 1', seed: 21, height: [0.9, 1.3], leaf: 0x6a2737, bush: true },    // Berberitze
  { preset: 'Bush 2', seed: 15, height: [1.0, 1.5], leaf: 0xc65a8c, bush: true },    // Rhododendron in Blüte
];
/** mittlere Helligkeit (linear) der Blattbilder von ez-tree, damit die Zielfarbe genau getroffen wird */
const LEAF_LUM: Record<string, number> = { oak: 0.176, ash: 0.162, aspen: 0.337, pine: 0.134 };

export interface Trees { group: THREE.Group; colliders: Collider[]; update(t: number, cam?: THREE.Vector3): void; }

function rng(seed: number) { return () => ((seed = (seed * 16807) % 2147483647) / 2147483647); }

/** Straßenbäume in Pflanzringen: Market Street (zwei Reihen) */
export const STREET_TREES: { x: number; z: number }[] = (() => {
  const out: { x: number; z: number }[] = [];
  const clear = (x: number, z: number) => {
    for (const sp of Object.values(SPOTS)) if (Math.hypot(sp.x - x, sp.z - z) < 6) return false;
    for (const st of Object.values(STARTS)) if (Math.hypot(st.x - x, st.z - z) < 16) return false; // erster Blick frei
    for (const b of BUILDINGS) {
      const lx = rotX(x - b.x, z - b.z, -b.rot), lz = rotZ(x - b.x, z - b.z, -b.rot);
      if (Math.abs(lx) < b.w / 2 + 3 && Math.abs(lz) < b.d / 2 + 3) return false;
    }
    for (const p of out) if (Math.hypot(p.x - x, p.z - z) < 9) return false;
    return true;
  };
  for (let x = -74; x <= 64; x += 12) for (const dz of [-6.2, 6.2]) { const z = -40 + dz; if (clear(x, z)) out.push({ x, z }); }
  return out;
})();

type Place = { x: number; z: number; v: number; s: number; r: number };
const FOOT = PATHS.filter((p) => p.kind === 'path' || p.kind === 'gravel');

function placements(): Place[] {
  const out: Place[] = [];
  { const r0 = rng(7); for (const t of STREET_TREES) out.push({ x: t.x, z: t.z, v: r0() < 0.5 ? V.oakM : V.ashM, s: r0() * 0.5, r: r0() * Math.PI * 2 }); }
  { const r0 = rng(17); BLVD_TREES.forEach((t, i) => out.push({ x: t.x, z: t.z, v: t.x < 0 ? V.ashM : (i % 5 === 2 ? V.cherry : V.oakM), s: 0.2 + r0() * 0.4, r: r0() * Math.PI * 2 })); }
  { const r0 = rng(23); for (const it of PLAZA_ITEMS) if (it.kind === 'island') out.push({ x: it.x, z: it.z, v: [V.oakM, V.ashM, V.cherry, V.maple, V.birch][it.seed % 5]!, s: 0.2 + r0() * 0.5, r: r0() * Math.PI * 2 }); }
  const r = rng(99);
  const ok = (x: number, z: number, minGap = 52, minPaved = 0.05) => {
    const sf = surfaceAt(x, z);
    if (sf.paved > minPaved || sf.edge < 2.5) return false; // kein Baum direkt am Pflaster (dafür gibt es Baum-Inseln mit Beet)
    if (Math.hypot((x - LAKE.x) / (LAKE.rx + 6), (z - LAKE.z) / (LAKE.rz + 6)) < 1) return false;
    for (const b of BUILDINGS) {
      const lx = rotX(x - b.x, z - b.z, -b.rot), lz = rotZ(x - b.x, z - b.z, -b.rot);
      if (Math.abs(lx) < b.w / 2 + 5 && Math.abs(lz) < b.d / 2 + 5) return false;
    }
    for (const b of OUTER) if (Math.hypot(x - b.x, z - b.z) < Math.hypot(b.w, b.d) / 2 + 4) return false;
    for (const p of out) if ((p.x - x) ** 2 + (p.z - z) ** 2 < minGap) return false;
    return true;
  };
  const pick = (list: number[]) => list[Math.floor(r() * list.length)]!;
  const tryAdd = (x: number, z: number, variants: number[]) => {
    if (!ok(x, z)) return;
    out.push({ x, z, v: pick(variants), s: r(), r: r() * Math.PI * 2 });
  };
  // Park (westlich), dichter am Rand, Lichtungen in der Mitte; Birken am See, Kiefergruppen im Süden
  for (let i = 0; i < 2600 && out.length < 230; i++) {
    const x = -280 + r() * 170, z = -170 + r() * 350;
    const clearing = Math.hypot(x + 150, z - 10) < 34 || Math.hypot(x + 210, z - 130) < 28 || Math.hypot(x + 120, z - 120) < 25 || Math.hypot(x + 220, z - 30) < 22;
    if (clearing) continue;
    const lake = Math.hypot((x - LAKE.x) / (LAKE.rx + 30), (z - LAKE.z) / (LAKE.rz + 30)) < 1;
    const south = z > 140 || (x < -235 && z > 60);
    tryAdd(x, z, lake ? [V.birch, V.birchL, V.birch, V.ashM, V.oakL] : south ? [V.pine, V.pineL, V.pine, V.oakL, V.birchL] : [V.oakL, V.oakM, V.ashM, V.ashL, V.birch, V.oakL, V.ashL, V.maple]);
  }
  // Gärten und Campus: kleinere, bunte Bäume dazwischen
  for (let i = 0; i < 900; i++) tryAdd(160 + r() * 130, -40 + r() * 230, [V.oakM, V.ashM, V.birch, V.cherry, V.maple, V.birchL]);
  // Schule ↔ Campus Wiese
  for (let i = 0; i < 400; i++) tryAdd(-40 + r() * 200, 60 + r() * 130, [V.oakL, V.oakM, V.ashM, V.birchL, V.cherry]);
  // Waldrand außerhalb (Horizont)
  for (let i = 0; i < 500; i++) {
    const a = r() * Math.PI * 2, d = 1.02 + r() * 0.2;
    const x = Math.cos(a) * (BOUNDS.maxX + 18) * d, z = Math.sin(a) * (BOUNDS.maxZ + 14) * d;
    tryAdd(x, z, [V.pine, V.pineL, V.oakM, V.ashL]);
  }
  // ── Büsche ──
  const nTrees = out.length;
  const bushOk = (x: number, z: number, gap = 2.2) => {
    const sf = surfaceAt(x, z);
    if (sf.paved > 0.02 || sf.edge < 0.6) return false;
    if (Math.hypot((x - LAKE.x) / (LAKE.rx + 3), (z - LAKE.z) / (LAKE.rz + 3)) < 1) return false;
    for (const sp of Object.values(SPOTS)) if (Math.hypot(sp.x - x, sp.z - z) < 4) return false;
    for (const st of Object.values(STARTS)) if (Math.hypot(st.x - x, st.z - z) < 6) return false;
    for (const b of BUILDINGS) {
      const lx = rotX(x - b.x, z - b.z, -b.rot), lz = rotZ(x - b.x, z - b.z, -b.rot);
      if (Math.abs(lx) < b.w / 2 + 1.5 && Math.abs(lz) < b.d / 2 + 1.5) return false;
    }
    for (let i = 0; i < out.length; i++) { const p = out[i]!; const g = i < nTrees ? 2.0 : gap; if ((p.x - x) ** 2 + (p.z - z) ** 2 < g * g) return false; }
    return true;
  };
  const bush = (x: number, z: number, variants: number[], force = false) => {
    if (!force && !bushOk(x, z)) return;
    out.push({ x, z, v: pick(variants), s: r(), r: r() * Math.PI * 2 });
  };
  // Pflanzstreifen der Alleen: zwischen den Bäumen (Beet-Mitte), keine Prüfung auf Belag
  for (const b of bedPoints(6.5)) {
    if (BLVD_TREES.some((t) => Math.hypot(t.x - b.x, t.z - b.z) < 3.6)) continue;
    if (r() < 0.35) continue;
    bush(b.x, b.z, [V.bushDeep, V.juniper, V.barberry, V.bushDeep, V.rhodo], true);
  }
  // Gruppen entlang der Fußwege, wechselnde Seiten
  for (const p of FOOT) {
    for (let i = 0; i < p.pts.length - 1; i++) {
      const [ax, az] = p.pts[i]!, [bx, bz] = p.pts[i + 1]!;
      const len = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / len, nz = (bx - ax) / len;
      for (let t = 6 + r() * 8; t < len - 4; t += 14 + r() * 12) {
        const side = r() < 0.5 ? -1 : 1, off = p.w / 2 + 1.6 + r() * 1.4;
        const cx = ax + ((bx - ax) * t) / len + nx * side * off, cz = az + ((bz - az) * t) / len + nz * side * off;
        const n = 2 + Math.floor(r() * 3);
        const set = p.kind === 'gravel' ? [V.bushDeep, V.bushLight, V.juniper] : [V.bushDeep, V.bushLight, V.barberry, V.rhodo, V.juniper];
        for (let k = 0; k < n; k++) bush(cx + ((bx - ax) / len) * (k - n / 2) * 1.6 + nx * side * (r() - 0.3) * 1.2, cz + ((bz - az) / len) * (k - n / 2) * 1.6 + nz * side * (r() - 0.3) * 1.2, set);
      }
    }
  }
  // Unterholz im Park: an Waldrändern und um Baumgruppen
  for (let i = 0; i < 1600; i++) {
    const t = out[Math.floor(r() * nTrees)]!;
    if (t.x > -100 || t.v === V.pine || t.v === V.pineL) continue;
    const a = r() * Math.PI * 2, d = 3 + r() * 4;
    bush(t.x + Math.cos(a) * d, t.z + Math.sin(a) * d, [V.bushDeep, V.bushLight, V.bushDeep, V.juniper]);
  }
  // Büsche in den Pflanzkübeln der Plätze
  for (const it of PLAZA_ITEMS) if (it.kind === 'planter') for (const a of [-1.3, 0.2, 1.5]) bush(it.x + Math.cos(it.rot) * a, it.z - Math.sin(it.rot) * a, [V.bushDeep, V.juniper, V.barberry, V.bushLight], true);
  // Ränder der Plätze (nicht vor den Gebäuden: dort ist gepflastert)
  for (const pl of PLAZAS) {
    for (let a = 0; a < Math.PI * 2; a += 9 / Math.max(pl.rx, pl.rz)) {
      if (r() < 0.45) continue;
      bush(pl.x + Math.cos(a) * (pl.rx + 2.6), pl.z + Math.sin(a) * (pl.rz + 2.6), [V.bushDeep, V.bushLight, V.rhodo, V.barberry]);
    }
  }
  // Vorgärten in Garden Homes: Hecke entlang der Front, dazu ein blühender Strauch
  for (const b of BUILDINGS.filter((bb) => bb.kind === 'house')) {
    for (let i = 0; i < 6; i++) {
      const lx = -b.w / 2 - 1 + (i * (b.w + 2)) / 5, lz = b.d / 2 + 4.2;
      bush(b.x + Math.cos(b.rot) * lx + Math.sin(b.rot) * lz, b.z - Math.sin(b.rot) * lx + Math.cos(b.rot) * lz, i === 2 ? [V.rhodo] : [V.bushDeep, V.juniper, V.bushLight]);
    }
  }
  return out;
}

/**
 * Blätter-Material von ez-tree nachrüsten: Instanzen (es ersetzt project_vertex ohne instanceMatrix) und Laubfarbe.
 * Farbe = Zielfarbe × Helligkeit des Blattbilds (so bleiben Blattform und Adern, der Farbton ist frei wählbar).
 */
function patchLeaves(mat: THREE.MeshPhongMaterial, color: THREE.Color, lum: number) {
  if (mat.userData.instPatched) return;
  const orig = mat.onBeforeCompile.bind(mat);
  mat.color.setRGB(1, 1, 1);
  mat.emissive.copy(color).multiplyScalar(0.12); // etwas Licht scheint durchs Laub
  mat.shininess = 6;
  mat.onBeforeCompile = (sh, r) => {
    orig(sh, r);
    sh.uniforms.uLeaf = { value: color };
    sh.vertexShader = sh.vertexShader.replace('mvPosition = modelViewMatrix * mvPosition;', '#ifdef USE_INSTANCING\n        mvPosition = instanceMatrix * mvPosition;\n#endif\n        mvPosition = modelViewMatrix * mvPosition;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uLeaf;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        { float l = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)) / ${lum.toFixed(3)};
          diffuseColor.rgb = uLeaf * mix(1.0, l, 0.8); }`);
  };
  mat.customProgramCacheKey = () => `leaf-${color.getHexString()}`;
  mat.userData.instPatched = true;
}

function makeTree(v: Variant, lod: 'near' | 'far'): Tree {
  const t = new Tree();
  t.loadPreset(v.preset as never);
  t.options.seed = v.seed;
  const o = t.options;
  if (v.bark) o.bark.type = v.bark as never;
  o.leaves.count = Math.round(o.leaves.count * (v.leaves ?? 1) * (lod === 'far' ? 0.42 : 0.7));
  if (lod === 'far') {
    // weniger Leaves, dafür größer → gleiche Silhouette; Äste grob
    o.leaves.size *= 1.6;
    for (const k of [0, 1, 2, 3] as const) { o.branch.sections[k] = Math.max(2, Math.ceil(o.branch.sections[k] * 0.4)); o.branch.segments[k] = Math.max(3, Math.ceil(o.branch.segments[k] * 0.5)); }
  } else {
    o.leaves.size *= 1.2;
    for (const k of [0, 1, 2, 3] as const) o.branch.segments[k] = Math.max(4, Math.ceil(o.branch.segments[k] * 0.75));
  }
  t.generate();
  return t;
}

const NEAR = 75; // m: bis hier volle Bäume mit Schatten (dichte Stadt: weiter sieht man selten)
const BUSH_NEAR = 40, BUSH_FAR = 95; // Büsche: nah mit Schatten, dahinter grob, ganz weit weg gar nicht

export function createTrees(): Trees {
  const group = new THREE.Group();
  group.name = 'trees';
  const places = placements();
  const colliders: Collider[] = [];
  const trees: Tree[] = [];
  type Slot = { mats: THREE.Matrix4[]; pos: THREE.Vector3[]; cols: THREE.Color[]; near: THREE.InstancedMesh[]; far: THREE.InstancedMesh[]; bush: boolean };
  const slots: Slot[] = [];
  VARIANTS.forEach((v, vi) => {
    const mine = places.filter((p) => p.v === vi);
    if (!mine.length) return;
    const slot: Slot = { mats: [], pos: [], cols: [], near: [], far: [], bush: !!v.bush };
    const leafCol = new THREE.Color(v.leaf);
    const jr = rng(vi * 977 + 5);
    const built = (['near', 'far'] as const).map((lod) => ({ lod, t: makeTree(v, lod) }));
    // Höhe der Vorlage messen → Maßstab für echte Baumhöhen
    const box = new THREE.Box3().setFromObject(built[0]!.t);
    const raw = Math.max(1, box.max.y - box.min.y);
    const q = new THREE.Quaternion(), sc = new THREE.Vector3();
    for (const p of mine) {
      const s = (v.height[0] + (v.height[1] - v.height[0]) * p.s) / raw;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.r);
      sc.setScalar(s);
      const at = new THREE.Vector3(p.x, ground(p.x, p.z) - 0.05, p.z);
      slot.mats.push(new THREE.Matrix4().compose(at, q, sc));
      slot.pos.push(at);
      // jede Pflanze etwas anders: Helligkeit und Gelbstich
      const k = 0.86 + jr() * 0.28, y = (jr() - 0.5) * 0.12;
      slot.cols.push(new THREE.Color(k * (1 + y), k, k * (1 - y * 0.5)));
      colliders.push({ x: p.x, z: p.z, r: v.bush ? 0.55 : 0.3 });
    }
    for (const { lod, t } of built) {
      trees.push(t);
      for (const part of [t.branchesMesh, t.leavesMesh]) {
        const mat = part.material as THREE.MeshPhongMaterial;
        if (part === t.leavesMesh) patchLeaves(mat, leafCol, LEAF_LUM[t.options.leaves.type] ?? 0.17);
        const inst = new THREE.InstancedMesh(part.geometry, mat, mine.length);
        if (part === t.leavesMesh) { inst.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(mine.length * 3), 3); }
        inst.count = 0;
        if (part === t.leavesMesh && lod === 'near') inst.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: mat.map, alphaTest: mat.alphaTest || 0.5 });
        inst.castShadow = lod === 'near';
        if (v.bush && lod === 'far') inst.castShadow = false;
        inst.userData.bark = part === t.branchesMesh;
        inst.receiveShadow = part === t.leavesMesh && lod === 'near';
        inst.frustumCulled = false;
        group.add(inst);
        slot[lod].push(inst);
      }
    }
    slots.push(slot);
  });
  for (const t of STREET_TREES) colliders.push({ x: t.x, z: t.z, r: 2.1 }); // Pflanzring
  // Nah/Fern neu verteilen, wenn sich der Spieler bewegt hat
  const last = new THREE.Vector3(1e9, 0, 0);
  const assign = (cam: THREE.Vector3) => {
    for (const s of slots) {
      let n = 0, f = 0;
      s.pos.forEach((p, i) => {
        const d = Math.hypot(p.x - cam.x, p.z - cam.z);
        if (s.bush && d > BUSH_FAR) return;
        const near = d < (s.bush ? BUSH_NEAR : NEAR);
        for (const m of near ? s.near : s.far) {
          if (s.bush && !near && m.userData.bark) continue; // ferne Büsche: Äste sieht man nicht
          m.setMatrixAt(near ? n : f, s.mats[i]!); if (m.instanceColor) m.setColorAt(near ? n : f, s.cols[i]!);
        }
        if (near) n++; else f++;
      });
      for (const m of s.near) { m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
      for (const m of s.far) { m.count = s.bush && m.userData.bark ? 0 : f; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    }
  };
  return {
    group, colliders,
    update(time, cam) {
      for (const t of trees) t.update(time);
      if (cam && Math.hypot(cam.x - last.x, cam.z - last.z) > 8) { last.copy(cam); assign(cam); }
    },
  };
}
