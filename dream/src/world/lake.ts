// Details am See: weicher Schaum-/Glanzring an der Wasserlinie, Schilf, Seerosen, ein Holzsteg, Ufersteine.
import * as THREE from 'three';
import { LAKE, WATER_LEVEL } from './layout';
import { ground } from './terrain';

function rng(seed: number) { return () => ((seed = (seed * 16807) % 2147483647) / 2147483647); }
const onEllipse = (a: number, k: number) => new THREE.Vector3(LAKE.x + Math.cos(a) * LAKE.rx * k, 0, LAKE.z + Math.sin(a) * LAKE.rz * k);

/** Steg: Winkel auf der Ellipse (West-Ufer) */
export const JETTY_ANGLE = Math.PI * 0.97;

export interface Lake { group: THREE.Group; update(t: number): void; }

export function createLake(): Lake {
  const group = new THREE.Group();
  group.name = 'lake-details';
  const r = rng(4242);
  const uniforms = { uTime: { value: 0 } };

  // ── Schaum-/Glanzring an der Wasserlinie ──
  {
    const seg = 160, inner = 0.975, outer = 1.035;
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      for (const [k, v] of [[inner, 0], [outer, 1]] as const) {
        const p = onEllipse(a, k);
        pos.push(p.x, WATER_LEVEL + 0.025, p.z); uv.push(i / seg, v);
      }
    }
    for (let i = 0; i < seg; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `varying vec2 vUv; uniform float uTime;
        float h(float x){ return fract(sin(x*127.1)*43758.5); }
        float n(float x){ float i=floor(x), f=fract(x); return mix(h(i), h(i+1.0), f*f*(3.0-2.0*f)); }
        void main(){
          float u = vUv.x * 900.0;
          // Wellen laufen ans Ufer: Band wandert mit der Zeit nach außen
          float wave = fract(vUv.y * 1.2 - uTime * 0.12 + n(u * 0.05) * 0.4);
          float band = smoothstep(0.0, 0.25, wave) * (1.0 - smoothstep(0.35, 0.7, wave));
          float edge = smoothstep(0.0, 0.35, vUv.y) * (1.0 - smoothstep(0.6, 1.0, vUv.y));
          float breakup = 0.45 + 0.55 * n(u * 0.6 + uTime * 0.4);
          float a = band * edge * breakup * 0.55;
          gl_FragColor = vec4(vec3(0.96, 0.98, 1.0), a);
        }`,
    });
    const ring = new THREE.Mesh(g, m);
    ring.renderOrder = 2;
    group.add(ring);
  }

  // ── Schilf: Büschel an einigen Uferabschnitten ──
  {
    const blade = new THREE.PlaneGeometry(0.05, 1.4, 1, 4);
    blade.translate(0, 0.7, 0);
    const p = blade.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) * (1 - y / 1.5)); }
    const mat = new THREE.MeshStandardMaterial({ color: 0x6b7f3a, roughness: 0.85, side: THREE.DoubleSide });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = uniforms.uTime;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vec4 wp = instanceMatrix * vec4(0.0,0.0,0.0,1.0);
          float sway = sin(uTime * 1.4 + wp.x * 0.7 + wp.z * 0.4) * 0.12 * position.y * position.y;
          transformed.x += sway; transformed.z += sway * 0.5;`);
    };
    const sections: [number, number][] = [[0.15, 0.55], [1.35, 1.8], [2.3, 2.7], [3.9, 4.5], [5.3, 5.8]];
    const count = 1100;
    const inst = new THREE.InstancedMesh(blade, mat, count);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3();
    let n = 0;
    for (const [a0, a1] of sections) {
      for (let c = 0; c < 26 && n < count; c++) {
        const a = a0 + (a1 - a0) * r();
        const k = 0.965 + r() * 0.06;
        const base = onEllipse(a, k);
        for (let b = 0; b < 8 && n < count; b++) {
          const x = base.x + (r() - 0.5) * 1.2, z = base.z + (r() - 0.5) * 1.2;
          const y = Math.max(ground(x, z), WATER_LEVEL - 0.25);
          e.set((r() - 0.5) * 0.25, r() * Math.PI, (r() - 0.5) * 0.25);
          q.setFromEuler(e);
          s.set(1, 0.6 + r() * 0.8, 1);
          m4.compose(new THREE.Vector3(x, y, z), q, s);
          inst.setMatrixAt(n++, m4);
        }
      }
    }
    inst.count = n;
    inst.castShadow = true;
    inst.receiveShadow = true;
    group.add(inst);
  }

  // ── Seerosenblätter (mit Kerbe), ein paar Blüten ──
  {
    const pad = new THREE.CircleGeometry(0.45, 24, 0.25, Math.PI * 2 - 0.5);
    pad.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ color: 0x3f6b2e, roughness: 0.55, side: THREE.DoubleSide });
    const count = 60;
    const inst = new THREE.InstancedMesh(pad, mat, count);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    const groups = [[0.6, 0.72], [2.0, 0.8], [3.4, 0.68], [4.9, 0.78]];
    let n = 0;
    for (const [a, k] of groups) {
      const c = onEllipse(a!, k!);
      for (let i = 0; i < 15 && n < count; i++) {
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * Math.PI * 2);
        s.setScalar(0.6 + r() * 0.8);
        m4.compose(new THREE.Vector3(c.x + (r() - 0.5) * 6, WATER_LEVEL + 0.02, c.z + (r() - 0.5) * 5), q, s);
        inst.setMatrixAt(n++, m4);
      }
    }
    inst.count = n;
    inst.receiveShadow = true;
    group.add(inst);
    const flower = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffd6e8, emissive: 0x402030, roughness: 0.5 }));
    for (let i = 0; i < 9; i++) {
      const [a, k] = groups[i % groups.length]!;
      const c = onEllipse(a!, k!);
      const f = flower.clone();
      f.position.set(c.x + (r() - 0.5) * 5, WATER_LEVEL + 0.04, c.z + (r() - 0.5) * 4);
      group.add(f);
    }
  }

  // ── Holzsteg mit Pfählen ──
  {
    const wood = new THREE.MeshStandardMaterial({ color: 0x9b7048, roughness: 0.75 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x5b4330, roughness: 0.85 });
    const start = onEllipse(JETTY_ANGLE, 1.08), end = onEllipse(JETTY_ANGLE, 0.78);
    const dir = end.clone().sub(start); const len = dir.length(); dir.normalize();
    const yaw = Math.atan2(dir.x, dir.z);
    const jetty = new THREE.Group();
    jetty.position.set(start.x, WATER_LEVEL + 0.45, start.z);
    jetty.rotation.y = yaw;
    const planks = Math.floor(len / 0.32);
    for (let i = 0; i < planks; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.06, 0.28), wood);
      b.position.set(0, 0, i * 0.32 + 0.16);
      b.rotation.y = (r() - 0.5) * 0.02;
      jetty.add(b);
    }
    for (let i = 0; i <= Math.floor(len / 2.2); i++) for (const x of [-1.0, 1.0]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 2.2, 10), dark);
      p.position.set(x, -0.9, Math.min(len - 0.2, i * 2.2 + 0.2));
      jetty.add(p);
    }
    for (const x of [-1.12, 1.12]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, len), dark);
      beam.position.set(x, -0.08, len / 2);
      jetty.add(beam);
    }
    jetty.traverse((o) => { const mm = o as THREE.Mesh; if (mm.isMesh) { mm.castShadow = true; mm.receiveShadow = true; } });
    group.add(jetty);
  }

  // ── Ufersteine ──
  {
    const mat = new THREE.MeshStandardMaterial({ color: 0x7d7468, roughness: 0.88 });
    for (let i = 0; i < 26; i++) {
      const g = new THREE.IcosahedronGeometry(0.35 + r() * 0.5, 3);
      const p = g.attributes.position as THREE.BufferAttribute;
      // weiche, flache Kiesel: gestaucht, mit sanfter Unebenheit statt Zacken
      const sx = 0.8 + r() * 0.5, sy = 0.45 + r() * 0.25, sz = 0.8 + r() * 0.5, ph = r() * 10;
      for (let k = 0; k < p.count; k++) {
        const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
        const bump = 1 + 0.08 * Math.sin(x * 7 + ph) * Math.sin(z * 6 + y * 5);
        p.setXYZ(k, x * sx * bump, y * sy * bump, z * sz * bump);
      }
      g.computeVertexNormals();
      const a = r() * Math.PI * 2;
      if (Math.abs(a - JETTY_ANGLE) < 0.15) continue;
      const at = onEllipse(a, 0.99 + r() * 0.07);
      const m = new THREE.Mesh(g, mat);
      m.position.set(at.x, Math.max(ground(at.x, at.z), WATER_LEVEL - 0.1), at.z);
      m.rotation.y = r() * 6;
      m.castShadow = true; m.receiveShadow = true;
      group.add(m);
    }
  }

  return { group, update(t) { uniforms.uTime.value = t; } };
}

/** Ellipsen-Normale (nach außen) an einem Punkt */
export function lakeNormal(x: number, z: number): THREE.Vector2 {
  return new THREE.Vector2((x - LAKE.x) / (LAKE.rx * LAKE.rx), (z - LAKE.z) / (LAKE.rz * LAKE.rz)).normalize();
}
