// Sternschnuppe hinter einer Person, jedes Mal wenn Stella spricht. Leuchtender Kopf + ausblendender Schweif (additiv, Bloom macht den Glanz).
import * as THREE from 'three';

const N = 48;
const N_SKY = 110;

export class ShootingStars {
  group = new THREE.Group();
  private active: { mesh: THREE.Points; head: THREE.Sprite; from: THREE.Vector3; to: THREE.Vector3; t: number; dur: number; trail: THREE.Vector3[]; n: number; arc: number; headSize: number }[] = [];
  private sprite: THREE.Texture;

  constructor(private scene: THREE.Scene) {
    scene.add(this.group);
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.25, 'rgba(255,230,250,0.9)'); grd.addColorStop(0.6, 'rgba(255,150,210,0.25)'); grd.addColorStop(1, 'rgba(255,150,210,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
    this.sprite = new THREE.CanvasTexture(c);
  }

  /** Bogen hinter dem Kopf, von oben links nach rechts unten (aus Sicht der Kamera) */
  spawn(head: THREE.Vector3, cam: THREE.Camera) {
    const camPos = cam.getWorldPosition(new THREE.Vector3());
    const away = head.clone().sub(camPos).setY(0).normalize();
    const right = new THREE.Vector3().crossVectors(away, new THREE.Vector3(0, 1, 0)).normalize();
    const base = head.clone().addScaledVector(away, 1.6);
    const from = base.clone().addScaledVector(right, -1.9).add(new THREE.Vector3(0, 1.4, 0));
    const to = base.clone().addScaledVector(right, 1.7).add(new THREE.Vector3(0, 0.25, 0));
    this.launch(from, to, 1.35, N, 1, 0.42, 0.35);
  }

  /** riesige Sternschnuppe quer über den Himmel vor der Blickrichtung (Aufwach-Intro) */
  spawnSky(cam: THREE.Camera) {
    const pos = cam.getWorldPosition(new THREE.Vector3());
    const fwd = cam.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
    const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
    const mid = pos.clone().addScaledVector(fwd, 320);
    const from = mid.clone().addScaledVector(right, -420).add(new THREE.Vector3(0, 230, 0));
    const to = mid.clone().addScaledVector(right, 360).add(new THREE.Vector3(0, 95, 0));
    this.launch(from, to, 2.8, N_SKY, 55, 26, 30);
  }

  private launch(from: THREE.Vector3, to: THREE.Vector3, dur: number, n: number, size: number, headSize: number, arc: number) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute('alpha', new THREE.BufferAttribute(new Float32Array(n), 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { map: { value: this.sprite }, uSize: { value: size } },
      vertexShader: `attribute float alpha; uniform float uSize; varying float vA; void main(){ vA = alpha; vec4 mv = modelViewMatrix*vec4(position,1.); gl_PointSize = (26.0*alpha+6.0) * (8.0 * uSize / -mv.z); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `uniform sampler2D map; varying float vA; void main(){ vec4 c = texture2D(map, gl_PointCoord); gl_FragColor = vec4(c.rgb*vec3(1.6,1.35,1.7), c.a*vA); }`,
    });
    const mesh = new THREE.Points(geo, mat);
    mesh.frustumCulled = false;
    const head3 = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.sprite, color: 0xffffff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
    head3.scale.setScalar(headSize);
    (head3.material as THREE.SpriteMaterial).color.setRGB(2.4, 2.1, 2.6);
    this.group.add(mesh, head3);
    this.active.push({ mesh, head: head3, from, to, t: 0, dur, trail: [], n, arc, headSize });
  }

  update(dt: number) {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const s = this.active[i]!;
      s.t += dt;
      const k = Math.min(1, s.t / s.dur);
      const e = 1 - Math.pow(1 - k, 2);
      const p = s.from.clone().lerp(s.to, e);
      p.y += Math.sin(e * Math.PI) * s.arc;
      if (k < 1) s.trail.unshift(p.clone());
      if (s.trail.length > s.n) s.trail.pop();
      const pos = s.mesh.geometry.attributes.position as THREE.BufferAttribute;
      const al = s.mesh.geometry.attributes.alpha as THREE.BufferAttribute;
      const fadeAll = k >= 1 ? Math.max(0, 1 - (s.t - s.dur) / 0.6) : 1;
      for (let j = 0; j < s.n; j++) {
        const q = s.trail[Math.min(j, s.trail.length - 1)] ?? p;
        pos.setXYZ(j, q.x, q.y, q.z);
        al.setX(j, j < s.trail.length ? Math.pow(1 - j / s.n, 1.6) * fadeAll : 0);
      }
      pos.needsUpdate = true; al.needsUpdate = true;
      s.head.position.copy(p);
      s.head.visible = k < 1;
      s.head.scale.setScalar(s.headSize * (1 + Math.sin(s.t * 40) * 0.12));
      if (s.t > s.dur + 0.6) {
        this.group.remove(s.mesh, s.head);
        s.mesh.geometry.dispose(); (s.mesh.material as THREE.Material).dispose(); (s.head.material as THREE.Material).dispose();
        this.active.splice(i, 1);
      }
    }
  }
}
