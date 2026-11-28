// Der eigene Körper im Schlafanzug: sichtbar beim Blick nach unten (Oberteil, Hose, Hausschuhe), Beine schwingen beim Gehen.
import * as THREE from 'three';
import type { Player } from './player';

function pajama(base: number, stripe: number, scale: number): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uA = { value: new THREE.Color(base) }; sh.uniforms.uB = { value: new THREE.Color(stripe) }; sh.uniforms.uS = { value: scale };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLocal;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLocal; uniform vec3 uA, uB; uniform float uS;')
      .replace('#include <color_fragment>', `
        float a = atan(vLocal.z, vLocal.x);
        float s = smoothstep(0.42, 0.5, abs(fract(a * uS / 6.2831) - 0.5) * 2.0);
        float thin = smoothstep(0.9, 0.95, abs(fract(a * uS / 6.2831 + 0.25) - 0.5) * 2.0);
        // feines Stoffkorn
        float grain = fract(sin(dot(floor(vLocal.xy*900.0), vec2(12.9,78.2)))*43758.5)*0.05;
        diffuseColor.rgb = mix(uA, uB, max(s, thin*0.6)) * (0.97 + grain);
      `);
  };
  return m;
}

export class PlayerBody {
  group = new THREE.Group();
  private legs: { hip: THREE.Group; knee: THREE.Group; ankle: THREE.Group; side: number }[] = [];
  private torso!: THREE.Group;

  constructor(private camera: THREE.Camera, scene: THREE.Scene) { scene.add(this.group); }

  async load(_base: string) {
    const top = pajama(0xe6edf7, 0x8aa4d4, 46);
    const pants = pajama(0xe6edf7, 0x8aa4d4, 30);
    const felt = new THREE.MeshStandardMaterial({ color: 0x9a8f86, roughness: 1 });
    const sole = new THREE.MeshStandardMaterial({ color: 0xece6dc, roughness: 0.9 });
    const button = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });

    // Oberteil: weiche Kapsel, vorne leicht abgeflacht, Knopfleiste
    this.torso = new THREE.Group();
    const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.155, 0.34, 6, 20), top);
    chest.scale.set(1.12, 1, 0.6);
    chest.position.set(0, 1.04, 0.1);
    this.torso.add(chest);
    for (let i = 0; i < 4; i++) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.006, 12), button);
      b.rotation.x = Math.PI / 2;
      b.position.set(0, 1.22 - i * 0.11, 0.008);
      this.torso.add(b);
    }
    // Hüfte/Bund
    const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.19, 0.16, 24), pants);
    waist.scale.set(1.15, 1, 0.8); waist.position.set(0, 0.9, -0.02);
    this.torso.add(waist);
    this.group.add(this.torso);

    // Beine: Hüfte → Knie → Knöchel, Hosenbeine als Drehkörper
    const leg = (top: number, bottom: number, len: number) => {
      const pts = [new THREE.Vector2(top, 0), new THREE.Vector2(top * 0.98, -len * 0.3), new THREE.Vector2((top + bottom) / 2, -len * 0.7), new THREE.Vector2(bottom, -len)];
      const g = new THREE.LatheGeometry(pts, 20);
      return g;
    };
    for (const side of [-1, 1]) {
      const hip = new THREE.Group(); hip.position.set(side * 0.1, 0.9, -0.1);
      const thigh = new THREE.Mesh(leg(0.085, 0.07, 0.45), pants); hip.add(thigh);
      const knee = new THREE.Group(); knee.position.y = -0.45; hip.add(knee);
      const shin = new THREE.Mesh(leg(0.07, 0.065, 0.4), pants); knee.add(shin);
      // weiter Hosensaum
      const hem = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.012, 8, 20), pants); hem.rotation.x = Math.PI / 2; hem.position.y = -0.4; knee.add(hem);
      const ankle = new THREE.Group(); ankle.position.y = -0.42; knee.add(ankle);
      // Hausschuh: Filz-Oberteil + helle Sohle, vorne rund
      const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.06, 20, 14), felt);
      shoe.scale.set(0.95, 0.62, 1.9); shoe.position.set(0, -0.015, -0.06);
      const s2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.16, 6, 14), sole);
      s2.rotation.x = Math.PI / 2; s2.scale.set(1.25, 1, 0.35); s2.position.set(0, -0.045, -0.06);
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.016, 8, 20), felt); cuff.rotation.x = Math.PI / 2; cuff.position.set(0, 0.012, -0.0);
      ankle.add(shoe, s2, cuff);
      this.group.add(hip);
      this.legs.push({ hip, knee, ankle, side });
    }
    this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  }

  update(_dt: number, p: Player) {
    // Körper steht unter der Kamera, etwas hinter den Augen
    const back = 0.2;
    this.group.position.set(p.pos.x + Math.sin(p.yaw) * back, p.pos.y, p.pos.z + Math.cos(p.yaw) * back);
    this.group.rotation.y = p.yaw;
    const walk = Math.min(1, p.speed / 2.3);
    const run = Math.min(1, Math.max(0, (p.speed - 2.4) / 2.6));
    for (const l of this.legs) {
      const ph = p.stride + (l.side > 0 ? Math.PI : 0);
      const swing = Math.sin(ph) * (0.42 + run * 0.25) * walk;
      l.hip.rotation.x = -swing;
      const lift = Math.max(0, Math.cos(ph)) * (0.55 + run * 0.6) * walk;
      l.knee.rotation.x = -(lift + 0.04);
      l.ankle.rotation.x = lift * 0.4 - swing * 0.2;
    }
    // Oberkörper neigt sich etwas beim Laufen, atmet im Stand
    this.torso.rotation.x = -run * 0.08;
    this.torso.position.y = Math.sin(performance.now() / 800) * 0.004;
    void this.camera;
  }
}
