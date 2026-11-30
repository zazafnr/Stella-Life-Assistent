// Viele kleine Teile zu wenigen Zeichenbefehlen zusammenfassen: je Material eine Geometrie (im Raum des Wurzelobjekts).
// Die Welt ist nicht durch Pixel, sondern durch die Zahl der Zeichenbefehle begrenzt – das spart viel, ohne dass man etwas sieht.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** quantisierte/verschachtelte Attribute (gltfpack) in einfache Float32-Attribute umwandeln (getX… rechnen „normalized“ um) */
function toFloat(g: THREE.BufferGeometry) {
  for (const a of Object.keys(g.attributes)) {
    const at = g.attributes[a] as THREE.BufferAttribute;
    if (!(at as unknown as { isInterleavedBufferAttribute?: boolean }).isInterleavedBufferAttribute && !at.normalized && at.array instanceof Float32Array) continue;
    const f = new Float32Array(at.count * at.itemSize);
    const get = [at.getX, at.getY, at.getZ, at.getW];
    for (let i = 0; i < at.count; i++) for (let c = 0; c < at.itemSize; c++) f[i * at.itemSize + c] = get[c]!.call(at, i);
    g.setAttribute(a, new THREE.BufferAttribute(f, at.itemSize));
  }
  g.morphAttributes = {};
}

export function mergeByMaterial(root: THREE.Object3D): Map<THREE.Material, THREE.BufferGeometry> {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const lists = new Map<THREE.Material, THREE.BufferGeometry[]>();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as unknown as THREE.SkinnedMesh).isSkinnedMesh || Array.isArray(m.material)) return;
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    toFloat(g);
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    let list = lists.get(m.material); if (!list) lists.set(m.material, (list = []));
    list.push(g);
  });
  const out = new Map<THREE.Material, THREE.BufferGeometry>();
  for (const [mat, list] of lists) {
    // nur gemeinsame Attribute behalten (sonst lässt sich nicht zusammenführen)
    const common = Object.keys(list[0]!.attributes).filter((a) => list.every((g) => g.attributes[a] && g.attributes[a]!.itemSize === list[0]!.attributes[a]!.itemSize));
    for (const g of list) for (const a of Object.keys(g.attributes)) if (!common.includes(a)) g.deleteAttribute(a);
    const merged = mergeGeometries(list, false);
    if (merged) { merged.computeBoundingSphere(); out.set(mat, merged); }
  }
  return out;
}

/** Statische Gruppe in je Material ein Mesh umbauen (Kinder werden ersetzt) */
export function flattenStatic(group: THREE.Group, shadows = true) {
  const merged = mergeByMaterial(group);
  for (const c of [...group.children]) group.remove(c);
  for (const [mat, g] of merged) {
    const m = new THREE.Mesh(g, mat);
    m.castShadow = shadows; m.receiveShadow = true; m.layers.set(2);
    group.add(m);
  }
}
