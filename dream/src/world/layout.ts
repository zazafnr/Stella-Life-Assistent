// Grundriss von „Haven, 2126“. x = Osten, z = Süden, Meter. Begehbar ca. x −300…300, z −200…200.
// Alles, was Ort hat (Wege, Gebäude, Szenario-Plätze), steht hier, damit Gelände, Gras, Kollision und Szenarien übereinstimmen.

export interface Spot { x: number; z: number; /** Blickrichtung der Figuren (rad, 0 = nach +z) */ face: number; }
export type V2 = [number, number];

export const BOUNDS = { minX: -290, maxX: 290, minZ: -190, maxZ: 190 };

export const LAKE = { x: -175, z: 70, rx: 52, rz: 36 };

/** Wege als Polylinien mit Breite. kind bestimmt Belag. */
export interface Path { pts: V2[]; w: number; kind: 'street' | 'path' | 'plaza' | 'gravel'; }

/** Ecken abrunden (Chaikin), Endpunkte bleiben */
export function smoothLine(pts: V2[], it = 3): V2[] {
  let p = pts;
  for (let k = 0; k < it; k++) {
    const o: V2[] = [p[0]!];
    for (let i = 0; i < p.length - 1; i++) {
      const [ax, az] = p[i]!, [bx, bz] = p[i + 1]!;
      if (i > 0) o.push([ax * 0.75 + bx * 0.25, az * 0.75 + bz * 0.25]);
      if (i < p.length - 2) o.push([ax * 0.25 + bx * 0.75, az * 0.25 + bz * 0.75]);
    }
    o.push(p[p.length - 1]!);
    p = o;
  }
  return p;
}

/**
 * Straßen außerhalb der Fußgängerzonen (streets.ts baut Fahrbahn, Bordsteine, Scooter-Spur, Grünstreifen, Gehsteig).
 * Querschnitt als Abstand von der Mittellinie: Fahrbahn | Bordstein | Scooter-Spur | Grünstreifen | Gehsteig.
 */
export type RoadKind = 'blvd' | 'lane';
export const PROFILE: Record<RoadKind, { road: number; curb: number; bike: number; green: number; walk: number }> = {
  blvd: { road: 3.3, curb: 3.55, bike: 5.25, green: 6.85, walk: 9.45 },
  lane: { road: 2.6, curb: 2.8, bike: 2.8, green: 2.8, walk: 4.8 },
};
export interface Street { id: string; pts: V2[]; kind: RoadKind; /** Zebrastreifen (Weltpunkte auf der Mittellinie) */ cross: V2[]; /** Einmündungen (Weltpunkt, Breite) */ joins: { at: V2; w: number }[]; /** Schwebeautos */ traffic: boolean; }
export const STREETS: Street[] = [
  // Parkallee: vom Park bis zur Market Street
  { id: 'park-blvd', kind: 'blvd', pts: smoothLine([[-206, 1.2], [-120, -10], [-91, -31.6]]), cross: [[-120.5, -10]], joins: [], traffic: true },
  // Skyport → Garden Homes
  { id: 'east-blvd', kind: 'blvd', pts: smoothLine([[148, -10], [200, -10], [264, -10]], 1), cross: [[176, -10]], joins: [{ at: [201.5, -10], w: 9.6 }], traffic: true },
  // Garden Homes Wohnstraße (ruhig, ohne Durchgangsverkehr)
  { id: 'homes-lane', kind: 'lane', pts: smoothLine([[201.5, -0.6], [206.5, 60], [216.5, 120]]), cross: [], joins: [], traffic: false },
];

export const PATHS: Path[] = [
  // Parkweg im Westen (setzt die Parkallee fort)
  { pts: [[-262, 10], [-205, 1.2]], w: 4, kind: 'gravel' },
  // Market Street (breite Fußgängerzone)
  { pts: [[-80, -40], [70, -40]], w: 30, kind: 'plaza' },
  // Market Street → Skyport Plaza (Fußgänger)
  { pts: [[70, -40], [110, -20]], w: 10, kind: 'plaza' },
  // Park-Rundweg um den See (Joggingweg)
  { pts: ellipse(LAKE.x, LAKE.z, LAKE.rx + 12, LAKE.rz + 10, 36), w: 3.2, kind: 'gravel' },
  // Park-Querweg
  { pts: [[-120, -10], [-130, 30], [-118, 110], [-90, 150]], w: 3, kind: 'gravel' },
  // Nord–Süd: Market → Schule
  { pts: [[-10, -40], [-5, 20], [10, 80], [40, 100]], w: 6, kind: 'path' },
  // Skyport → Campus
  { pts: [[110, -20], [130, 40], [160, 110], [180, 130]], w: 6, kind: 'path' },
  // Schule ↔ Campus
  { pts: [[40, 100], [100, 120], [180, 130]], w: 5, kind: 'path' },
  // Straßen (Belag unter der Straßenfläche, Abstand für Häuser und Bäume)
  ...STREETS.map((st): Path => ({ pts: st.pts, w: PROFILE[st.kind].walk * 2, kind: 'street' })),
];

/** befestigte Flächen (Kreis/Ellipse) */
export const PLAZAS: { x: number; z: number; rx: number; rz: number; kind: Path['kind'] }[] = [
  { x: 115, z: -20, rx: 34, rz: 26, kind: 'plaza' },   // Skyport Plaza
  { x: 40, z: 110, rx: 30, rz: 22, kind: 'plaza' },    // Schulhof
  { x: 180, z: 140, rx: 32, rz: 20, kind: 'path' },    // Campus-Platz
  { x: -10, z: -40, rx: 22, rz: 14, kind: 'plaza' },   // Market Square
];

export type BuildingKind = 'tower' | 'house' | 'shop' | 'cafe' | 'school' | 'library' | 'hall' | 'station' | 'workshop' | 'kiosk' | 'office';
export interface Building { id: string; kind: BuildingKind; x: number; z: number; rot: number; w: number; d: number; h: number; sign?: string; color?: string; /** Turmstil (arch.ts) */ style?: 0 | 1 | 2 | 3; /** Erdgeschoss begehbar (interiors.ts) */ open?: RoomKind; }

/** begehbare Läden und Restaurants: Gebäude-id → Einrichtung (interiors.ts) */
export type RoomKind = 'grocery' | 'florist' | 'bakery' | 'hardware' | 'cafe' | 'trattoria';
const ROOMS: Record<string, RoomKind> = { freshday: 'grocery', florist: 'florist', bakery: 'bakery', hardware: 'hardware', cafe: 'cafe', trattoria: 'trattoria', 'campus-cafe': 'cafe' };

export const BUILDINGS: Building[] = [
  // Market Street Nordseite (Fronten nach +z)
  { id: 'freshday', kind: 'shop', x: -55, z: -62, rot: 0, w: 26, d: 16, h: 9, sign: 'FreshDay', color: '#9bc59d' },
  { id: 'florist', kind: 'shop', x: -27, z: -60, rot: 0, w: 12, d: 12, h: 7, sign: 'Bloom & Co.', color: '#f2b5c4' },
  { id: 'tower-m1', kind: 'tower', x: -5, z: -72, rot: 0, w: 20, d: 18, h: 92, style: 0 },
  { id: 'bakery', kind: 'shop', x: 20, z: -60, rot: 0, w: 12, d: 12, h: 8, sign: 'Crumb', color: '#f0d39a' },
  { id: 'hardware', kind: 'shop', x: 46, z: -62, rot: 0, w: 20, d: 16, h: 9, sign: 'Toolhouse', color: '#e8a56a' },
  // Market Street Südseite (Fronten nach −z)
  { id: 'cafe', kind: 'cafe', x: -50, z: -18, rot: Math.PI, w: 16, d: 12, h: 8, sign: 'Sunday Café', color: '#d7c3a8' },
  { id: 'tower-m2', kind: 'tower', x: -20, z: -14, rot: Math.PI, w: 16, d: 16, h: 58, style: 2 },
  { id: 'trattoria', kind: 'cafe', x: 10, z: -18, rot: Math.PI, w: 14, d: 12, h: 8, sign: 'Trattoria Sole', color: '#e6a07a' },
  { id: 'tower-m3', kind: 'tower', x: 40, z: -12, rot: Math.PI, w: 18, d: 18, h: 110, style: 3 },
  // Skyport
  { id: 'station', kind: 'station', x: 130, z: -48, rot: 0, w: 40, d: 14, h: 12, sign: 'Skyport' },
  { id: 'office', kind: 'office', x: 150, z: 12, rot: -Math.PI / 2, w: 24, d: 20, h: 38, sign: 'Commons' },
  { id: 'tower-s1', kind: 'tower', x: 85, z: -72, rot: 0, w: 22, d: 22, h: 150, style: 1 },
  // Garden Homes (Westseite Fronten nach +x, Ostseite nach −x)
  { id: 'house-1', kind: 'house', x: 188, z: 20, rot: Math.PI / 2, w: 12, d: 10, h: 8 },
  { id: 'house-2', kind: 'house', x: 190, z: 48, rot: Math.PI / 2, w: 12, d: 10, h: 9 },
  { id: 'house-3', kind: 'house', x: 192, z: 78, rot: Math.PI / 2, w: 12, d: 10, h: 8 },
  { id: 'house-4', kind: 'house', x: 224, z: 25, rot: -Math.PI / 2, w: 12, d: 10, h: 9 },
  { id: 'house-5', kind: 'house', x: 227, z: 55, rot: -Math.PI / 2, w: 12, d: 10, h: 8 },
  { id: 'house-6', kind: 'house', x: 230, z: 88, rot: -Math.PI / 2, w: 12, d: 10, h: 10 },
  // Schule
  { id: 'school', kind: 'school', x: 40, z: 140, rot: Math.PI, w: 50, d: 18, h: 13, sign: 'Parkside School' },
  // Campus
  { id: 'library', kind: 'library', x: 205, z: 165, rot: Math.PI, w: 34, d: 18, h: 16, sign: 'Library' },
  { id: 'hall', kind: 'hall', x: 150, z: 168, rot: Math.PI, w: 30, d: 18, h: 14, sign: 'Lecture Hall A' },
  { id: 'workshop', kind: 'workshop', x: 238, z: 128, rot: -Math.PI / 2, w: 20, d: 14, h: 9, sign: 'Workshop' },
  { id: 'campus-cafe', kind: 'cafe', x: 165, z: 112, rot: 0, w: 12, d: 10, h: 7, sign: 'Bean Lab', color: '#cfd8c1' },
  // Park-Kiosk
  { id: 'kiosk', kind: 'kiosk', x: -120, z: 40, rot: Math.PI / 2, w: 6, d: 6, h: 4, sign: 'Lake Kiosk' },
];

for (const b of BUILDINGS) if (ROOMS[b.id]) b.open = ROOMS[b.id];

/** Bahn des Sky-Busses (Ellipse in 55 m Höhe, siehe traffic.ts) */
export const BUS_PATH: V2[] = ellipse(60, 20, 220, 140, 64);

/** Luftspuren der Flugautos (x, Höhe, z). Türme halten Abstand davon. */
export const AIR_LANES: { pts: [number, number, number][]; n: number; speed: number }[] = [
  // über der Hauptachse, zwei Höhen in Gegenrichtung
  { pts: [[-340, 22, 6], [-200, 24, -4], [-100, 26, -30], [0, 27, -40], [100, 26, -22], [200, 24, -6], [340, 22, -2]], n: 8, speed: 15 },
  { pts: [[340, 34, -12], [200, 32, -16], [100, 34, -34], [0, 36, -48], [-100, 33, -42], [-200, 32, -14], [-340, 30, -6]], n: 8, speed: 17 },
  // tief über der Market Street, langsam (gut zu sehen)
  { pts: [[-90, 14, -36], [-40, 15, -42], [0, 15, -38], [40, 15, -42], [90, 14, -34], [130, 16, -10], [90, 18, 6], [0, 18, 4], [-90, 16, 0]], n: 8, speed: 9 },
  // niedrige Runde über der Skyport Plaza und dem Brunnen
  { pts: [[80, 12, -30], [140, 13, -28], [132, 12, -8], [110, 11, 14], [85, 12, 20], [70, 13, -5]], n: 4, speed: 8 },
  // Nord–Süd über Skyport und Campus
  { pts: [[120, 28, -260], [118, 30, -60], [140, 30, 40], [170, 28, 120], [190, 26, 260]], n: 5, speed: 14 },
  { pts: [[40, 40, 260], [20, 42, 120], [0, 44, 0], [17, 44, -62], [14, 42, -120], [-40, 40, -260]], n: 5, speed: 16 },
  // Schleife hoch über dem Park
  { pts: [[-120, 48, -120], [-260, 50, -60], [-280, 52, 120], [-120, 50, 170], [-60, 48, 40]], n: 4, speed: 13 },
  // hohe Expressspur rund um die Stadt
  { pts: [[-300, 70, -230], [0, 75, -260], [300, 72, -230], [330, 74, 0], [300, 70, 230], [0, 68, 250], [-300, 72, 230], [-330, 70, 0]], n: 10, speed: 24 },
];

// Szenario-Plätze. face: Blickrichtung (rad um y), 0 = Blick nach +z.
const s = (x: number, z: number, face = 0): Spot => ({ x, z, face });
/** Platz in einem begehbaren Laden, in dessen eigenen Koordinaten (x quer, z nach vorn zur Tür, face 0 = Blick zur Tür) */
function inRoom(id: string, lx: number, lz: number, face: number): Spot {
  const b = BUILDINGS.find((bb) => bb.id === id)!;
  const c = Math.cos(b.rot), sn = Math.sin(b.rot);
  return { x: b.x + lx * c + lz * sn, z: b.z - lx * sn + lz * c, face: face + b.rot };
}
export const SPOTS: Record<string, Spot> = {
  'market-corner': s(-70, -34, Math.PI / 2),
  'freshday-aisle': inRoom('freshday', 2.3, 0.2, -Math.PI / 2),   // im Laden, Gang neben der Obstinsel
  'florist-front': s(-27, -49, 0.2),
  'bench-oak': s(-140, 15, 0.6),
  'skybus-stop': s(118, -36, Math.PI),
  'cafe-terrace': s(-52, -28, -0.3),
  'lawn-north': s(-150, 20, 1.2),
  'skyport-rail': s(95, -10, Math.PI / 2),
  'cafe-window': s(-44, -27, 0.4),
  fountain: s(115, -18, 0),
  'garden-hiro': s(198, 22, Math.PI / 2),
  'market-square': s(-10, -40, 0),
  'hardware-door': s(46, -50, 0.1),
  'jogging-path': s(-175 + 64, 70, 0),
  'willow-lawn': s(-205, 20, 0.8),
  'garden-grace': s(200, 50, Math.PI / 2),
  'porch-mateo': s(217, 57, -Math.PI / 2),
  playground: s(-95, 120, 2.2),
  'picnic-blanket': s(-130, 125, 0.3),
  'lake-bench': s(-175, 118, Math.PI),
  'meadow-south': s(-210, 130, 0),
  'skybus-cabin': s(140, -34, 0),
  'garbage-truck': s(204.4, 70, 0),   // Gehsteig der Wohnstraße, Müllauto steht daneben
  'delivery-van': s(208.6, 100, 0),
  'office-steps': s(138, 12, Math.PI / 2),
  'lake-path': s(-175, 70 - 46, Math.PI / 2),
  'bench-willow': s(-230, 50, 1.4),
  'rooftop-terrace': s(100, 10, 0.4),
  'door-adaeze': s(220, 88, -Math.PI / 2),
  'fountain-east': s(128, -12, -0.6),
  'cafe-terrace-2': s(10, -28, 0.2),
  'skybus-stop-2': s(100, -36, Math.PI),
  'schoolyard-tree': s(30, 112, 0.5),
  'bike-racks': s(62, 118, -0.7),
  'break-bench': s(18, 100, 0.9),
  'break-bench-2': s(25, 96, 0.9),
  'campus-lawn': s(185, 145, 0),
  'library-steps': s(205, 152, 0),
  'campus-path': s(150, 100, 0.6),
  'campus-cafe': s(165, 122, Math.PI),
  'campus-gate': s(130, 115, -0.4),
  'lecture-hall': s(150, 156, 0),
  'school-path': s(5, 50, 0),
  'skybus-cabin-2': s(146, -34, 0),
  workshop: s(228, 128, Math.PI / 2),
  'school-entrance': s(40, 128, Math.PI),
  // in den Läden und Restaurants (interiors.ts baut Tische/Stühle für Sitz-Szenarien passend dazu)
  'bakery-counter': inRoom('bakery', 0.5, -0.35, Math.PI),
  'trattoria-table': inRoom('trattoria', 3.5, 2.1, -Math.PI / 2),
  'cafe-counter': inRoom('cafe', -1.0, -4.1, 0),
  'toolhouse-aisle': inRoom('hardware', 0, -1.2, Math.PI / 2),
  'florist-counter': inRoom('florist', 0.3, -3.95, 0),
  'beanlab-table': inRoom('campus-cafe', 2.9, 1.0, -Math.PI / 2),
};
/** Sitz-Szenarien in Innenräumen: Tisch vor dem Platz, Stühle unter den Figuren (gleiche Aufstellung wie director.ts arrange) */
export const SEAT_SPOTS = ['trattoria-table', 'beanlab-table'];

export const STARTS = {
  park: { x: -150, z: 6, yaw: Math.PI * 0.85 },    // Wiese am Park (hinter der Parkallee), Blick über den See
  school: { x: 20, z: 70, yaw: Math.PI * 0.95 },   // Weg zur Schule, Blick auf den Schulhof
};

export function ellipse(cx: number, cz: number, rx: number, rz: number, n: number): V2[] {
  const out: V2[] = [];
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2; out.push([cx + Math.cos(a) * rx, cz + Math.sin(a) * rz]); }
  return out;
}

/** Abstand eines Punktes zu einer Polylinie */
export function distToPolyline(x: number, z: number, pts: V2[]): number {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i]!, [bx, bz] = pts[i + 1]!;
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    const px = ax + dx * t - x, pz = az + dz * t - z;
    best = Math.min(best, Math.hypot(px, pz));
  }
  return best;
}

/** 0 = Wiese, 1 = voll befestigt; plus Belagsart und Abstand zur nächsten befestigten Fläche (m, innen negativ) */
export function surfaceAt(x: number, z: number): { paved: number; kind: Path['kind'] | 'grass'; edge: number; flat: number } {
  let paved = 0; let kind: Path['kind'] | 'grass' = 'grass'; let edge = 99; let flat = 0;
  for (const p of PATHS) {
    const d = distToPolyline(x, z, p.pts) - p.w / 2;
    edge = Math.min(edge, d);
    const v = p.kind === 'street' ? 1 - smooth(-0.2, 0.6, d) : 1 - smooth(0, 1.2, d); // Straßen: scharfe Kante (Randstein)
    if (v > paved) { paved = v; kind = p.kind; }
  }
  for (const p of PLAZAS) {
    const d = (Math.hypot((x - p.x) / p.rx, (z - p.z) / p.rz) - 1) * Math.min(p.rx, p.rz);
    edge = Math.min(edge, d);
    const v = 1 - smooth(0, 1.5, d);
    if (v > paved) { paved = v; kind = p.kind; }
  }
  for (const b of BUILDINGS) {
    if (Math.abs(x - b.x) > b.w + b.d + 30 || Math.abs(z - b.z) > b.w + b.d + 30) continue;
    const lx = rotX(x - b.x, z - b.z, -b.rot), lz = rotZ(x - b.x, z - b.z, -b.rot);
    // Wohnhäuser: Garten rundum (Rasen, aber eben wie ein Platz)
    const house = b.kind === 'house';
    const d = house ? Math.max(Math.abs(lx) - b.w / 2 - 0.3, Math.abs(lz) - b.d / 2 - 0.3) : Math.max(Math.abs(lx) - b.w / 2 - 3, Math.abs(lz) - b.d / 2 - 3);
    edge = Math.min(edge, d);
    const v = 1 - smooth(0, 1.5, d);
    if (v > paved) { paved = v; kind = 'plaza'; }
    if (house) flat = Math.max(flat, 1 - smooth(0, 4, Math.max(Math.abs(lx) - b.w / 2 - 6, Math.abs(lz) - b.d / 2 - 8)));
  }
  return { paved, kind, edge, flat: Math.max(flat, paved) };
}

/** Lage eines Punktes zu einer Polylinie: Strecke entlang (m), Seite (+1 = rechts in Laufrichtung, wie die Normale von pointAt), Abstand */
export function project(pts: V2[], x: number, z: number): { along: number; side: number; dist: number; dir: V2 } {
  let best = Infinity, along = 0, side = 1, acc = 0, dir: V2 = [1, 0];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i]!, [bx, bz] = pts[i + 1]!;
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz) || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (len * len)));
    const px = ax + dx * t - x, pz = az + dz * t - z, d = Math.hypot(px, pz);
    if (d < best) { best = d; along = acc + t * len; side = Math.sign(dx * (z - az) - dz * (x - ax)) || 1; dir = [dx / len, dz / len]; }
    acc += len;
  }
  return { along, side, dist: best, dir };
}

/** Punkt auf einer Polylinie bei Strecke s, plus Normale (rechts in Laufrichtung; x = Osten, z = Süden) */
export function pointAt(pts: V2[], s: number): { x: number; z: number; nx: number; nz: number; dx: number; dz: number } {
  let acc = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i]!, [bx, bz] = pts[i + 1]!;
    const len = Math.hypot(bx - ax, bz - az) || 1;
    if (s <= acc + len || i === pts.length - 2) {
      const t = Math.max(0, Math.min(1, (s - acc) / len)), dx = (bx - ax) / len, dz = (bz - az) / len;
      return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, nx: -dz, nz: dx, dx, dz };
    }
    acc += len;
  }
  return { x: 0, z: 0, nx: 0, nz: 1, dx: 1, dz: 0 };
}
export function lineLength(pts: V2[]): number { let l = 0; for (let i = 0; i < pts.length - 1; i++) l += Math.hypot(pts[i + 1]![0] - pts[i]![0], pts[i + 1]![1] - pts[i]![1]); return l; }

export const rotX = (x: number, z: number, a: number) => x * Math.cos(a) + z * Math.sin(a);
export const rotZ = (x: number, z: number, a: number) => -x * Math.sin(a) + z * Math.cos(a);
export function smooth(a: number, b: number, x: number) { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

/** Gelände: sanfte Hügel, flach um Wege und Gebäude, Senke für den See. */
function hill(x: number, z: number) { return Math.sin(x * 0.011) * Math.cos(z * 0.013) * 3.2 + Math.sin(x * 0.027 + 1.3) * Math.sin(z * 0.021 + 0.4) * 1.4 + Math.sin((x + z) * 0.05) * 0.35; }
function rimAt(x: number, z: number) { const ex = Math.max(0, Math.abs(x) - 275) / 50, ez = Math.max(0, Math.abs(z) - 175) / 40; return (ex * ex + ez * ez) * 0.3; }
export function heightAt(x: number, z: number): number {
  const n = hill(x, z);
  // Ränder steigen an (natürliche Begrenzung); nur leicht: draußen geht die Stadt weiter
  const rim = rimAt(x, z);
  const pv = surfaceAt(x, z).flat;
  let h = n * (1 - pv * 0.85) + rim;
  // Straßen quer waagrecht (Höhe der Mittellinie), sanfter Übergang ins Gelände – sonst kippt der Gehsteig und Figuren versinken
  for (const st of STREETS) {
    const W = PROFILE[st.kind].walk;
    const pr = project(st.pts, x, z);
    if (pr.dist > W + 7) continue;
    const c = pointAt(st.pts, pr.along);
    const hc = hill(c.x, c.z) * 0.15 + rimAt(c.x, c.z);
    const k = 1 - smooth(W - 0.3, W + 7, pr.dist);
    h = h * (1 - k) + hc * k;
  }
  // See: ruhiges Becken. Wasserlinie genau am Ellipsenrand (ld = 1), sanfter Uferhang, Hügel erst weiter draußen
  const ld = Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz);
  if (ld < 2.7) {
    if (ld < 1) return WATER_LEVEL - 0.06 - 2.4 * (1 - smooth(0.25, 1.0, ld));
    const bank = WATER_LEVEL - 0.06 + 0.5 * smooth(1.0, 1.3, ld) + 0.25 * smooth(1.3, 1.75, ld);
    const k = smooth(1.25, 2.7, ld) ** 1.5; // breiter, weicher Übergang zu den Hügeln
    h = Math.max(bank, bank * (1 - k) + h * k);
  }
  return h;
}

export const WATER_LEVEL = -0.9;

// Verdichtung: zusätzliche Türme und Terrassenbauten überall dort, wo nichts im Weg ist (Wege, Plätze, See, Szenario-Orte,
// Luftspuren, Park). Feste Zufallsfolge, damit die Stadt immer gleich aussieht.
(function densify() {
  let seed = 2126;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const placed: Building[] = [...BUILDINGS];
  const free = (x: number, z: number, rad: number, tall: boolean) => {
    if (x < BOUNDS.minX + rad + 6 || x > BOUNDS.maxX - rad - 6 || z < BOUNDS.minZ + rad + 6 || z > BOUNDS.maxZ - rad - 6) return false;
    // Park: See mit Wiesen und Lichtungen bleibt frei
    if (Math.hypot((x - LAKE.x) / (LAKE.rx + 62), (z - LAKE.z) / (LAKE.rz + 58)) < 1) return false;
    if (Math.hypot(x + 150, z - 10) < 40 || Math.hypot(x + 210, z - 130) < 30 || Math.hypot(x + 120, z - 120) < 30) return false;
    if (Math.hypot((x - LAKE.x) / (LAKE.rx + 30), (z - LAKE.z) / (LAKE.rz + 30)) < 1 + rad / 40) return false;
    for (const p of PATHS) if (distToPolyline(x, z, p.pts) < rad + p.w / 2 + 4) return false;
    for (const p of PLAZAS) if (Math.hypot((x - p.x) / (p.rx + rad + 4), (z - p.z) / (p.rz + rad + 4)) < 1) return false;
    for (const b of placed) if (Math.hypot(x - b.x, z - b.z) < rad + Math.hypot(b.w, b.d) / 2 + 4) return false;
    for (const sp of Object.values(SPOTS)) if (Math.hypot(x - sp.x, z - sp.z) < rad + 10) return false;
    for (const st of Object.values(STARTS)) if (Math.hypot(x - st.x, z - st.z) < rad + 25) return false;
    if (tall && distToPolyline(x, z, BUS_PATH) < rad + 10) return false;
    for (const l of AIR_LANES) if ((tall || Math.min(...l.pts.map((p) => p[1])) < 32) && distToPolyline(x, z, l.pts.map(([a, , c]) => [a, c] as V2)) < rad + 8) return false;
    return true;
  };
  let n = 0;
  for (let gz = BOUNDS.minZ; gz <= BOUNDS.maxZ; gz += 21) {
    for (let gx = BOUNDS.minX; gx <= BOUNDS.maxX; gx += 21) {
      const x = gx + (r() - 0.5) * 10, z = gz + (r() - 0.5) * 10;
      const tall = r() < 0.55;
      const w = tall ? 14 + r() * 10 : 14 + r() * 14, d = tall ? 14 + r() * 8 : 12 + r() * 10;
      const rad = Math.hypot(w, d) / 2;
      if (!free(x, z, rad, tall)) continue;
      const b: Building = tall
        ? { id: `fill-${n++}`, kind: 'tower', x, z, rot: Math.round(r() * 4) * (Math.PI / 2) + (r() - 0.5) * 0.3, w, d, h: 55 + r() * 95, style: Math.floor(r() * 4) as 0 | 1 | 2 | 3 }
        : { id: `fill-${n++}`, kind: 'office', x, z, rot: Math.round(r() * 4) * (Math.PI / 2), w, d, h: 12 + r() * 18 };
      BUILDINGS.push(b); placed.push(b);
    }
  }
})();

/** Äußerer Stadtring knapp außerhalb der Grenze (nicht begehbar, aber sichtbar): Türme und Terrassenbauten statt Wald und Hügel */
export const OUTER: Building[] = (() => {
  let seed = 4242;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const out: Building[] = [];
  for (let ring = 0; ring < 3; ring++) {
    const k = 1.07 + ring * 0.11;
    const n = 46 + ring * 8;
    for (let i = 0; i < n; i++) {
      const a = ((i + r() * 0.5) / n) * Math.PI * 2;
      const x = Math.cos(a) * (BOUNDS.maxX + 12) * k, z = Math.sin(a) * (BOUNDS.maxZ + 12) * k * 1.05;
      const tall = r() < 0.4 + ring * 0.2;
      const w = 16 + r() * 16, d = 14 + r() * 12;
      if (out.some((b) => Math.hypot(b.x - x, b.z - z) < (Math.hypot(w, d) + Math.hypot(b.w, b.d)) / 2 + 3)) continue;
      if (AIR_LANES.some((l) => distToPolyline(x, z, l.pts.map(([p, , q]) => [p, q] as V2)) < Math.hypot(w, d) / 2 + 8)) continue; // Luftspuren frei
      out.push(tall
        ? { id: `outer-${ring}-${i}`, kind: 'tower', x, z, rot: -a + Math.PI / 2, w, d, h: 50 + r() * 90 + ring * 30, style: Math.floor(r() * 4) as 0 | 1 | 2 | 3 }
        : { id: `outer-${ring}-${i}`, kind: 'office', x, z, rot: -a + Math.PI / 2, w, d, h: 14 + r() * 22 });
    }
  }
  return out;
})();
