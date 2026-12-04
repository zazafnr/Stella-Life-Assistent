// Kleinkram aus Blender (props-v3.glb): Bänke an Sitzplätzen, Rollstuhl, Laternen, Fahrradständer, Pflanzkübel, Picknickdecke.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { SPOTS, PATHS, SEAT_SPOTS, PROFILE, surfaceAt } from './layout';
import { STREET_INFO, BLVD_TREES } from './streets';
import { pointAt } from './layout';
import { floorHook } from '../people/people';
import { SCENARIOS } from '../../scenarios/scenarios';
import { ground } from './terrain';
import { flattenStatic } from './merge';

export function createProps(base: string): THREE.Group {
  const group = new THREE.Group();
  group.name = 'props';
  new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${base}/models/props-v3.glb`).then((g) => {
    const get = (n: string) => g.scene.getObjectByName(n);
    const put = (name: string, x: number, z: number, rot: number, dy = 0) => {
      const src = get(name); if (!src) return;
      const o = src.clone(true);
      o.position.set(x, (floorHook.fn?.(x, z) ?? ground(x, z)) + dy, z); o.rotation.y = rot;
      o.traverse((m) => { const mm = m as THREE.Mesh; if (mm.isMesh) { mm.castShadow = true; mm.receiveShadow = true; } });
      group.add(o);
    };
    // Bänke an allen Sitz-Szenarien (Bank hinter den Figuren)
    const seated = new Set<string>();
    for (const s of SCENARIOS) if (s.pose === 'sit' && !seated.has(s.spot) && !/cabin/.test(s.spot) && !SEAT_SPOTS.includes(s.spot) && s.spot !== 'freshday-aisle') { // in Läden: Stühle aus interiors.ts
      seated.add(s.spot);
      const sp = SPOTS[s.spot]!;
      if (s.spot.includes('picnic')) { put('blanket_root', sp.x, sp.z, sp.face); continue; }
      const n = new Set(SCENARIOS.filter((x) => x.spot === s.spot).flatMap((x) => x.cast)).size;
      // Bank-Mitte etwas hinter den Figuren, Ausrichtung wie die Figuren
      const bx = sp.x - Math.sin(sp.face) * 0.15, bz = sp.z - Math.cos(sp.face) * 0.15;
      put('bench', bx, bz, sp.face, 0);
      if (n > 2) put('bench', bx + Math.cos(sp.face) * 1.9, bz - Math.sin(sp.face) * 1.9, sp.face);
    }
    // Sitzplätze im Sky-Bus-Wartebereich
    for (const spot of ['skybus-cabin', 'skybus-cabin-2']) { const sp = SPOTS[spot]!; put('bench', sp.x, sp.z - 0.15, sp.face); }
    // Rollstuhl für Amara
    { const sp = SPOTS['freshday-aisle']!; put('wheelchair', sp.x, sp.z, sp.face + Math.PI); }
    // Fahrradständer am Schulhof
    { const sp = SPOTS['bike-racks']!; put('bikerack', sp.x + 2.5, sp.z + 1.5, sp.face); }
    // Laternen entlang der Wege, alle ~28 m, seitlich versetzt
    for (const p of PATHS) {
      if (p.kind === 'gravel' || p.kind === 'street') continue;
      for (let i = 0; i < p.pts.length - 1; i++) {
        const [ax, az] = p.pts[i]!, [bx, bz] = p.pts[i + 1]!;
        const len = Math.hypot(bx - ax, bz - az), n = Math.floor(len / 28);
        const nx = -(bz - az) / len, nz = (bx - ax) / len;
        for (let k = 0; k < n; k++) {
          const t = (k + 0.5) / n;
          const off = p.w / 2 + 0.8;
          const x = ax + (bx - ax) * t + nx * off, z = az + (bz - az) * t + nz * off;
          if (surfaceAt(x, z).paved > 0.99 && p.kind !== 'plaza') continue;
          put('lamp', x, z, Math.atan2(-nx, -nz));
        }
      }
    }
    // Straßenlaternen: Alleen im Pflanzstreifen zwischen den Bäumen, Wohnstraße am Gehsteigrand (Licht zur Fahrbahn)
    for (const info of STREET_INFO) {
      const P = PROFILE[info.st.kind];
      const u = info.st.kind === 'blvd' ? (P.bike + P.green) / 2 : P.walk - 0.35;
      for (const side of [1, -1]) for (let s = info.st.kind === 'blvd' ? 4 : 10 + (side > 0 ? 12 : 0); s < info.len - 3; s += info.st.kind === 'blvd' ? 26 : 24) {
        const f = pointAt(info.st.pts, s);
        const x = f.x + f.nx * u * side, z = f.z + f.nz * u * side;
        if (BLVD_TREES.some((t) => Math.hypot(t.x - x, t.z - z) < 3) || info.cross.some((c) => Math.abs(c - s) < 4) || info.joins.some((j) => Math.abs(j.at - s) < j.w / 2 + 2)) continue;
        if (Object.values(SPOTS).some((sp) => Math.hypot(sp.x - x, sp.z - z) < 3)) continue;
        put('lamp', x, z, Math.atan2(-f.nx * side, -f.nz * side), info.st.kind === 'blvd' ? 0.11 : 0.03);
      }
    }
    // Pflanzkübel auf der Market Street
    // (Mitte der Market Street: jetzt Wasserbecken, buildings.ts) – Kübel nur noch an den Beckenenden
    for (const x of [-66, -18, 0, 66]) put('planter', x, -40, Math.PI / 2);
    // alles steht still: je Material ein Mesh (vorher ~430 Einzelteile = ~430 Zeichenbefehle, dazu Schatten)
    flattenStatic(group);
  }).catch((e) => console.warn('props', e));
  return group;
}
