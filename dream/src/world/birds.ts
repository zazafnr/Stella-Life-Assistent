// Vogelschwärme: einfache Vogel-Silhouetten (instanziert), Flügelschlag im Vertex-Shader, Schwarm folgt einer wandernden Bahn.
import * as THREE from 'three';

const PER = 14;

export class Birds {
  mesh: THREE.InstancedMesh;
  private flocks: { c: THREE.Vector3; a: number; r: number; h: number; s: number; off: THREE.Vector3[]; ph: number[] }[] = [];
  private flap: THREE.InstancedBufferAttribute;

  constructor(scene: THREE.Scene) {
    // Körper + zwei Flügel (x = Spannweite, z = vorne)
    const v = [
      0, 0, 0.22, -0.04, 0, -0.18, 0.04, 0, -0.18,     // Körper
      0, 0, 0.08, -0.32, 0.02, -0.04, 0, 0, -0.1,      // linker Flügel
      0, 0, 0.08, 0, 0, -0.1, 0.32, 0.02, -0.04,       // rechter Flügel
      0, 0, -0.14, -0.07, 0, -0.26, 0.07, 0, -0.26,   // Schwanz
    ];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.computeVertexNormals();
    this.flap = new THREE.InstancedBufferAttribute(new Float32Array(PER * 4), 1);
    g.setAttribute('aFlap', this.flap);
    const mat = new THREE.MeshStandardMaterial({ color: 0x2b2a30, roughness: 0.9, side: THREE.DoubleSide });
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFlap;')
        .replace('#include <begin_vertex>', 'vec3 transformed = position; float span = abs(position.x); transformed.y += sin(aFlap) * span * 0.9;');
    };
    this.mesh = new THREE.InstancedMesh(g, mat, PER * 4);
    this.mesh.frustumCulled = false;
    this.mesh.scale.setScalar(1);
    scene.add(this.mesh);
    const centers: [number, number, number, number][] = [[-170, 70, 60, 26], [20, 60, 90, 32], [180, 80, 70, 38], [-60, -60, 110, 45]];
    for (const [x, z, r, h] of centers) {
      this.flocks.push({ c: new THREE.Vector3(x, h, z), a: Math.random() * 6, r, h, s: 0.05 + Math.random() * 0.04,
        off: Array.from({ length: PER }, () => new THREE.Vector3((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 9)),
        ph: Array.from({ length: PER }, () => Math.random() * 6) });
    }
  }

  update(dt: number, _cam: THREE.Vector3) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1.2, 1.2, 1.2);
    let i = 0;
    for (const f of this.flocks) {
      f.a += dt * f.s;
      const pos = new THREE.Vector3(f.c.x + Math.cos(f.a) * f.r, f.h + Math.sin(f.a * 2.3) * 5, f.c.z + Math.sin(f.a * 1.3) * f.r * 0.7);
      const vel = new THREE.Vector3(-Math.sin(f.a) * f.r, Math.cos(f.a * 2.3) * 11.5, Math.cos(f.a * 1.3) * f.r * 0.91).normalize();
      q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), vel);
      for (let k = 0; k < PER; k++) {
        const o = f.off[k]!;
        o.x += Math.sin(f.a * 7 + k) * dt * 0.6; o.z += Math.cos(f.a * 6 + k * 1.7) * dt * 0.6;
        f.ph[k]! += dt * (11 + (k % 4));
        const glide = Math.sin(f.a * 3 + k) > 0.6;
        this.flap.setX(i, glide ? 0.15 : Math.sin(f.ph[k]!) * 0.9);
        m.compose(pos.clone().add(o), q, s);
        this.mesh.setMatrixAt(i++, m);
      }
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.flap.needsUpdate = true;
  }
}
