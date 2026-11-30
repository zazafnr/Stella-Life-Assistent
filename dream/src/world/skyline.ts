// Ferne Skyline rund um Haven: hohe Glastürme hinter den Randhügeln (nicht begehbar, ohne Schatten, vereinfachte Geschosse).
import * as THREE from 'three';
import { BOUNDS, OUTER } from './layout';
import { emptyParts, makeMaterials, place, rng, tower, terrace, holoTexture } from './arch';
import { heightAt } from './layout';
import { addMerged } from './buildings';

export function createSkyline(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'skyline';
  const mats = makeMaterials();
  const all = new Map<string, THREE.BufferGeometry[]>();
  const r = rng(90210);
  const ax = BOUNDS.maxX, az = BOUNDS.maxZ;
  const placed: { x: number; z: number; rad: number }[] = [];
  let tries = 0;
  // äußerer Stadtring (direkt hinter der Grenze, mit Terrassen und Pflanzen, aber vereinfacht)
  for (const b of OUTER) {
    const parts = emptyParts();
    const rb = rng(b.id.length * 977 + Math.round(b.x * 13 + b.z));
    if (b.kind === 'tower') tower(parts, { w: b.w, d: b.d, h: b.h, style: b.style ?? 0, detail: 0, light: rb() < 0.5 ? 'cool' : 'warm', glass: Math.round(b.x * 7 + b.z) % 3 === 0 ? 'glass2' : 'glass' }, rb);
    else terrace(parts, { w: b.w, d: b.d, h: b.h, fh: 3.8, greenery: 0.6, detail: 0 }, rb);
    const y = heightAt(b.x, b.z) - 0.3;
    place(all, parts, new THREE.Matrix4().compose(new THREE.Vector3(b.x, y, b.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), b.rot), new THREE.Vector3(1, 1, 1)), y, b.kind === 'tower' ? 3.6 : 3.8, 300);
    placed.push({ x: b.x, z: b.z, rad: Math.hypot(b.w, b.d) / 2 });
  }
  const nOuter = placed.length;
  while (placed.length < nOuter + 130 && tries++ < 6000) {
    const a = r() * Math.PI * 2;
    const k = 1.45 + Math.pow(r(), 1.3) * 1.8; // Abstand: hinter dem Stadtring bis weit draußen
    const x = Math.cos(a) * ax * k, z = Math.sin(a) * az * k * 1.25;
    const w = 22 + r() * 26, d = 20 + r() * 22, rad = Math.hypot(w, d) / 2;
    if (placed.some((p) => Math.hypot(p.x - x, p.z - z) < p.rad + rad + 10)) continue;
    placed.push({ x, z, rad });
    const far = (k - 1.45) / 1.8;
    const h = 90 + r() * 140 + far * 220 + (r() < 0.12 ? 180 : 0);
    const style = Math.floor(r() * 4) as 0 | 1 | 2 | 3;
    const parts = emptyParts();
    const top = tower(parts, { w, d, h, style, detail: 0, light: r() < 0.6 ? 'cool' : 'warm', glass: placed.length % 3 === 1 ? 'glass2' : 'glass' }, r);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, -12, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * Math.PI), new THREE.Vector3(1, 1, 1));
    place(all, parts, m, -12, 3.6, 500);
    // Leuchttafeln an einigen Türmen (zur Stadt hin)
    if (r() < 0.18 && top > 120) {
      const mat = new THREE.MeshBasicMaterial({ map: holoTexture([['HAVEN', 'City of gardens'], ['Skyline Loop', 'Express · 2 min'], ['Lumen', 'Open air cinema'], ['Tidewater', 'Riverside parks']][placed.length % 4] as [string, string], (placed.length * 47) % 360), toneMapped: false, color: new THREE.Color(1.3, 1.3, 1.3), fog: true });
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(16, 32), mat);
      const dl = Math.hypot(x, z);
      pl.position.set(x - (x / dl) * (rad + 1.5), 40 + r() * 50, z - (z / dl) * (rad + 1.5));
      pl.lookAt(0, pl.position.y, 0);
      group.add(pl);
    }
  }
  addMerged(group, all, mats, false);
  // Stadtboden draußen (unter allem, hinter dem Gelände): helle Platten-Farbe, verschwindet im Dunst
  const floor = new THREE.Mesh(new THREE.RingGeometry(250, 3800, 64, 1), new THREE.MeshStandardMaterial({ color: 0x8d8a84, roughness: 0.9 }));
  floor.rotateX(-Math.PI / 2); floor.position.y = -0.6; floor.receiveShadow = false; floor.name = 'outer-floor';
  group.add(floor);
  return group;
}
