// Bäume mit ez-tree (MIT, prozedural): einige Varianten erzeugen, dann als InstancedMesh verteilen (Park, Gärten, Campus, Waldrand).
import * as THREE from 'three';
import { Tree } from '@dgreenheck/ez-tree';
import { surfaceAt, LAKE, BUILDINGS, OUTER, rotX, rotZ, BOUNDS, SPOTS, PATHS, STARTS, distToPolyline } from './layout';
import { ground } from './terrain';
import type { Collider } from '../engine/player';

/** height: Zielhöhe in Metern (ez-tree-Vorlagen sind 45–90 m hoch und werden auf echte Parkbaum-Größen gebracht) */
interface Variant { preset: string; seed: number; height: [number, number]; leaves?: number; tint?: number; }
const VARIANTS: Variant[] = [
  { preset: 'Oak Large', seed: 11, height: [15, 19], leaves: 0.7 },
  { preset: 'Oak Medium', seed: 23, height: [11, 15] },
  { preset: 'Ash Medium', seed: 5, height: [13, 17] },
  { preset: 'Ash Large', seed: 41, height: [16, 21], leaves: 0.7 },
  { preset: 'Aspen Medium', seed: 17, height: [12, 16] },
  { preset: 'Pine Medium', seed: 3, height: [16, 23] },
];

export interface Trees { group: THREE.Group; colliders: Collider[]; update(t: number, cam?: THREE.Vector3): void; }

function rng(seed: number) { return () => ((seed = (seed * 16807) % 2147483647) / 2147483647); }

/** Plätze für Bäume suchen: nicht auf Wegen, nicht im See, nicht in Häusern. */
/** Straßenbäume in Pflanzringen: Market Street (zwei Reihen) und die Hauptachse (beide Seiten) */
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
  const main = PATHS[0]!.pts;
  for (let i = 0; i < main.length - 1; i++) {
    const [ax, az] = main[i]!, [bx, bz] = main[i + 1]!;
    const len = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / len, nz = (bx - ax) / len;
    for (let t = 9; t < len - 4; t += 17) for (const side of [-1, 1]) {
      const x = ax + ((bx - ax) * t) / len + nx * side * 6.8, z = az + ((bz - az) * t) / len + nz * side * 6.8;
      if (x > -95 && x < 75 && Math.abs(z + 40) < 12) continue; // Market Street hat eigene Reihen
      if (Math.hypot((x - LAKE.x) / (LAKE.rx + 8), (z - LAKE.z) / (LAKE.rz + 8)) < 1) continue;
      let onPath = false;
      for (const p of PATHS.slice(1)) if (distToPolyline(x, z, p.pts) < p.w / 2 + 1) onPath = true;
      if (!onPath && clear(x, z)) out.push({ x, z });
    }
  }
  return out;
})();

function placements(): { x: number; z: number; v: number; s: number; r: number }[] {
  const out: { x: number; z: number; v: number; s: number; r: number }[] = [];
  { const r0 = rng(7); for (const t of STREET_TREES) out.push({ x: t.x, z: t.z, v: r0() < 0.5 ? 1 : 2, s: r0() * 0.5, r: r0() * Math.PI * 2 }); }
  const r = rng(99);
  const ok = (x: number, z: number, minPaved = 0.05) => {
    if (surfaceAt(x, z).paved > minPaved) return false;
    if (Math.hypot((x - LAKE.x) / (LAKE.rx + 6), (z - LAKE.z) / (LAKE.rz + 6)) < 1) return false;
    for (const b of BUILDINGS) {
      const lx = rotX(x - b.x, z - b.z, -b.rot), lz = rotZ(x - b.x, z - b.z, -b.rot);
      if (Math.abs(lx) < b.w / 2 + 5 && Math.abs(lz) < b.d / 2 + 5) return false;
    }
    for (const b of OUTER) if (Math.hypot(x - b.x, z - b.z) < Math.hypot(b.w, b.d) / 2 + 4) return false;
    for (const p of out) if ((p.x - x) ** 2 + (p.z - z) ** 2 < 52) return false;
    return true;
  };
  const tryAdd = (x: number, z: number, variants: number[]) => {
    if (!ok(x, z)) return;
    out.push({ x, z, v: variants[Math.floor(r() * variants.length)]!, s: r(), r: r() * Math.PI * 2 });
  };
  // Park (westlich), dichter am Rand, Lichtungen in der Mitte
  for (let i = 0; i < 2400 && out.length < 170; i++) {
    const x = -280 + r() * 170, z = -170 + r() * 350;
    const clearing = Math.hypot(x + 150, z - 10) < 34 || Math.hypot(x + 210, z - 130) < 28 || Math.hypot(x + 120, z - 120) < 25 || Math.hypot(x + 220, z - 30) < 22;
    if (!clearing) tryAdd(x, z, [0, 1, 2, 3, 4]);
  }
  // Gärten und Campus
  for (let i = 0; i < 900; i++) {
    const x = 160 + r() * 130, z = -40 + r() * 230;
    tryAdd(x, z, [1, 2, 4]);
  }
  // Schule ↔ Campus Wiese
  for (let i = 0; i < 400; i++) tryAdd(-40 + r() * 200, 60 + r() * 130, [0, 1, 2]);
  // Waldrand außerhalb (Horizont)
  for (let i = 0; i < 500; i++) {
    const a = r() * Math.PI * 2, d = 1.02 + r() * 0.2;
    const x = Math.cos(a) * (BOUNDS.maxX + 18) * d, z = Math.sin(a) * (BOUNDS.maxZ + 14) * d;
    tryAdd(x, z, [5, 5, 1, 3]);
  }
  return out;
}

/** Blätter-Material von ez-tree für Instanzen nachrüsten (es ersetzt project_vertex ohne instanceMatrix) */
function patchLeaves(mat: THREE.MeshPhongMaterial) {
  if (mat.userData.instPatched) return;
  const orig = mat.onBeforeCompile.bind(mat);
  mat.onBeforeCompile = (sh, r) => {
    orig(sh, r);
    sh.vertexShader = sh.vertexShader.replace('mvPosition = modelViewMatrix * mvPosition;', '#ifdef USE_INSTANCING\n        mvPosition = instanceMatrix * mvPosition;\n#endif\n        mvPosition = modelViewMatrix * mvPosition;');
  };
  mat.userData.instPatched = true;
}

function makeTree(v: Variant, lod: 'near' | 'far'): Tree {
  const t = new Tree();
  t.loadPreset(v.preset as never);
  t.options.seed = v.seed;
  const o = t.options;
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

export function createTrees(): Trees {
  const group = new THREE.Group();
  group.name = 'trees';
  const places = placements();
  const colliders: Collider[] = [];
  const trees: Tree[] = [];
  type Slot = { mats: THREE.Matrix4[]; pos: THREE.Vector3[]; near: THREE.InstancedMesh[]; far: THREE.InstancedMesh[] };
  const slots: Slot[] = [];
  VARIANTS.forEach((v, vi) => {
    const mine = places.filter((p) => p.v === vi);
    if (!mine.length) return;
    const slot: Slot = { mats: [], pos: [], near: [], far: [] };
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
      colliders.push({ x: p.x, z: p.z, r: 0.3 });
    }
    for (const { lod, t } of built) {
      trees.push(t);
      for (const part of [t.branchesMesh, t.leavesMesh]) {
        const mat = part.material as THREE.MeshPhongMaterial;
        if (part === t.leavesMesh) { patchLeaves(mat); mat.color.setRGB(0.92, 1.18, 0.78); mat.emissive?.setRGB(0.045, 0.08, 0.022); } // saftiger, Licht scheint durchs Laub
        const inst = new THREE.InstancedMesh(part.geometry, mat, mine.length);
        inst.count = 0;
        if (part === t.leavesMesh && lod === 'near') inst.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: mat.map, alphaTest: mat.alphaTest || 0.5 });
        inst.castShadow = lod === 'near';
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
        const near = Math.hypot(p.x - cam.x, p.z - cam.z) < NEAR;
        for (const m of near ? s.near : s.far) m.setMatrixAt(near ? n : f, s.mats[i]!);
        if (near) n++; else f++;
      });
      for (const m of s.near) { m.count = n; m.instanceMatrix.needsUpdate = true; }
      for (const m of s.far) { m.count = f; m.instanceMatrix.needsUpdate = true; }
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
