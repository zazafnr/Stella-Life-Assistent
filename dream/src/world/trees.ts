// Bäume mit ez-tree (MIT, prozedural): einige Varianten erzeugen, dann als InstancedMesh verteilen (Park, Gärten, Campus, Waldrand).
import * as THREE from 'three';
import { Tree } from '@dgreenheck/ez-tree';
import { surfaceAt, LAKE, BUILDINGS, rotX, rotZ, BOUNDS } from './layout';
import { ground } from './terrain';
import type { Collider } from '../engine/player';

interface Variant { preset: string; seed: number; scale: [number, number]; leaves?: number; tint?: number; }
const VARIANTS: Variant[] = [
  { preset: 'Oak Large', seed: 11, scale: [0.8, 1.0], leaves: 0.7 },
  { preset: 'Oak Medium', seed: 23, scale: [0.9, 1.15] },
  { preset: 'Ash Medium', seed: 5, scale: [0.85, 1.1] },
  { preset: 'Ash Large', seed: 41, scale: [0.75, 0.95], leaves: 0.7 },
  { preset: 'Aspen Medium', seed: 17, scale: [0.9, 1.1] },
  { preset: 'Pine Medium', seed: 3, scale: [0.85, 1.15] },
];

export interface Trees { group: THREE.Group; colliders: Collider[]; update(t: number): void; }

function rng(seed: number) { return () => ((seed = (seed * 16807) % 2147483647) / 2147483647); }

/** Plätze für Bäume suchen: nicht auf Wegen, nicht im See, nicht in Häusern. */
function placements(): { x: number; z: number; v: number; s: number; r: number }[] {
  const out: { x: number; z: number; v: number; s: number; r: number }[] = [];
  const r = rng(99);
  const ok = (x: number, z: number, minPaved = 0.05) => {
    if (surfaceAt(x, z).paved > minPaved) return false;
    if (Math.hypot((x - LAKE.x) / (LAKE.rx + 6), (z - LAKE.z) / (LAKE.rz + 6)) < 1) return false;
    for (const b of BUILDINGS) {
      const lx = rotX(x - b.x, z - b.z, -b.rot), lz = rotZ(x - b.x, z - b.z, -b.rot);
      if (Math.abs(lx) < b.w / 2 + 5 && Math.abs(lz) < b.d / 2 + 5) return false;
    }
    for (const p of out) if ((p.x - x) ** 2 + (p.z - z) ** 2 < 110) return false;
    return true;
  };
  const tryAdd = (x: number, z: number, variants: number[]) => {
    if (!ok(x, z)) return;
    out.push({ x, z, v: variants[Math.floor(r() * variants.length)]!, s: r(), r: r() * Math.PI * 2 });
  };
  // Park (westlich), dichter am Rand, Lichtungen in der Mitte
  for (let i = 0; i < 900 && out.length < 75; i++) {
    const x = -280 + r() * 170, z = -170 + r() * 350;
    const clearing = Math.hypot(x + 150, z - 10) < 34 || Math.hypot(x + 210, z - 130) < 28 || Math.hypot(x + 120, z - 120) < 25 || Math.hypot(x + 220, z - 30) < 22;
    if (!clearing) tryAdd(x, z, [0, 1, 2, 3, 4]);
  }
  // Gärten und Campus
  for (let i = 0; i < 500; i++) {
    const x = 160 + r() * 130, z = -40 + r() * 230;
    tryAdd(x, z, [1, 2, 4]);
  }
  // Schule ↔ Campus Wiese
  for (let i = 0; i < 200; i++) tryAdd(-40 + r() * 200, 60 + r() * 130, [0, 1, 2]);
  // Waldrand außerhalb (Horizont)
  for (let i = 0; i < 700; i++) {
    const a = r() * Math.PI * 2, d = 1.03 + r() * 0.25;
    const x = Math.cos(a) * (BOUNDS.maxX + 18) * d, z = Math.sin(a) * (BOUNDS.maxZ + 14) * d;
    tryAdd(x, z, [5, 5, 1, 3]);
  }
  return out;
}

export function createTrees(): Trees {
  const group = new THREE.Group();
  group.name = 'trees';
  const places = placements();
  const colliders: Collider[] = [];
  const trees: Tree[] = [];
  VARIANTS.forEach((v, vi) => {
    const t = new Tree();
    t.loadPreset(v.preset as never);
    t.options.seed = v.seed;
    if (v.leaves) t.options.leaves.count = Math.round(t.options.leaves.count * v.leaves);
    t.generate();
    trees.push(t);
    const mine = places.filter((p) => p.v === vi);
    if (!mine.length) return;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    for (const part of [t.branchesMesh, t.leavesMesh]) {
      const mat = part.material as THREE.MeshPhongMaterial;
      if (part === t.leavesMesh && !mat.userData.instPatched) {
        // ez-tree ersetzt project_vertex ohne instanceMatrix → nachrüsten
        const orig = mat.onBeforeCompile.bind(mat);
        mat.onBeforeCompile = (sh, r) => {
          orig(sh, r);
          sh.vertexShader = sh.vertexShader.replace('mvPosition = modelViewMatrix * mvPosition;', '#ifdef USE_INSTANCING\n        mvPosition = instanceMatrix * mvPosition;\n#endif\n        mvPosition = modelViewMatrix * mvPosition;');
        };
        mat.userData.instPatched = true;
        mat.color.multiplyScalar(1.0);
      }
      const inst = new THREE.InstancedMesh(part.geometry, mat, mine.length);
      if (part === t.leavesMesh) inst.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: mat.map, alphaTest: mat.alphaTest || 0.5 });
      mine.forEach((p, i) => {
        const s = v.scale[0] + (v.scale[1] - v.scale[0]) * p.s;
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.r);
        sc.setScalar(s);
        m.compose(new THREE.Vector3(p.x, ground(p.x, p.z) - 0.15, p.z), q, sc);
        inst.setMatrixAt(i, m);
      });
      inst.castShadow = true;
      inst.receiveShadow = part === t.leavesMesh;
      inst.computeBoundingSphere();
      group.add(inst);
    }
    for (const p of mine) colliders.push({ x: p.x, z: p.z, r: 0.45 });
  });
  return { group, colliders, update(time) { for (const t of trees) t.update(time); } };
}
