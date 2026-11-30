// Himmel: physikalischer Himmel (Sky.js), Sonne mit Schatten, Wolkenschicht, Umgebungslicht aus dem Himmel (PMREM), leichter Dunst.
import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { Lensflare, LensflareElement } from 'three/examples/jsm/objects/Lensflare.js';

export interface SkyRig {
  sun: THREE.DirectionalLight;
  sunDir: THREE.Vector3;
  update(dt: number, focus: THREE.Vector3): void;
}

export function createSky(scene: THREE.Scene, renderer: THREE.WebGLRenderer): SkyRig {
  const sky = new Sky();
  sky.scale.setScalar(4500);
  deepen(sky.material, 0.62);
  const u = sky.material.uniforms;
  u.turbidity!.value = 1.4;
  u.rayleigh!.value = 2.1;
  u.mieCoefficient!.value = 0.0024;
  u.mieDirectionalG!.value = 0.82;
  // Vormittag, Sonne im Südosten
  const elevation = 27, azimuth = 140; // tiefer, goldener Vormittag wie im Zielbild
  const sunDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - elevation), THREE.MathUtils.degToRad(azimuth));
  u.sunPosition!.value.copy(sunDir);
  scene.add(sky);

  const clouds = cloudLayer();
  scene.add(clouds);

  // Umgebungslicht aus dem Himmel
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const skyEnv = new Sky(); skyEnv.scale.setScalar(1000);
  deepen(skyEnv.material, 0.72);
  Object.assign(skyEnv.material.uniforms.sunPosition!.value, sunDir);
  for (const k of ['turbidity', 'rayleigh', 'mieCoefficient', 'mieDirectionalG'] as const) skyEnv.material.uniforms[k]!.value = u[k]!.value;
  envScene.add(skyEnv);
  // Boden im Env, damit Reflexionen nach unten grünlich-warm statt schwarz sind
  const ground = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x4f5a3a, side: THREE.BackSide }));
  envScene.add(ground);
  // Wolken auch in den Spiegelungen (Glastürme spiegeln dann Wolken wie im Zielbild); far groß genug für Himmel, Boden und Wolken
  envScene.add(cloudLayer());
  scene.environment = pmrem.fromScene(envScene, 0.02, 0.1, 5000).texture;
  scene.environmentIntensity = 0.95;
  pmrem.dispose();

  scene.fog = new THREE.FogExp2(0xa9c8ea, 0.00048);

  const sun = new THREE.DirectionalLight(0xffdca8, 5.6);
  sun.castShadow = true;
  sun.shadow.camera.layers.enable(2);
  sun.shadow.mapSize.set(4096, 4096);
  const sc = sun.shadow.camera;
  sc.left = -110; sc.right = 110; sc.top = 110; sc.bottom = -110; sc.near = 1; sc.far = 700;
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.035;
  sun.shadow.radius = 2.5;
  scene.add(sun, sun.target);

  // Sonnenstern mit Blendenflecken (wie im Zielbild); Lensflare prüft selbst, ob die Sonne verdeckt ist
  const flareHolder = new THREE.PointLight(0xffffff, 0, 1);
  const lf = new Lensflare();
  lf.addElement(new LensflareElement(flareTex('star'), 700, 0, new THREE.Color(1, 0.95, 0.85)));
  lf.addElement(new LensflareElement(flareTex('glow'), 380, 0, new THREE.Color(1, 0.9, 0.7)));
  lf.addElement(new LensflareElement(flareTex('ring'), 90, 0.35, new THREE.Color(0.7, 0.85, 1)));
  lf.addElement(new LensflareElement(flareTex('glow'), 60, 0.55, new THREE.Color(0.6, 1, 0.8)));
  lf.addElement(new LensflareElement(flareTex('ring'), 140, 0.8, new THREE.Color(1, 0.8, 0.9)));
  flareHolder.add(lf);
  scene.add(flareHolder);

  const hemi = new THREE.HemisphereLight(0xe4e3de, 0x9a8466, 0.8); // neutral-warme Schatten wie im Zielbild
  scene.add(hemi);

  const texel = 220 / 4096;
  return {
    sun, sunDir,
    update(dt, focus) {
      // Schattenkamera folgt dem Spieler, auf Texel gerastet (kein Flimmern)
      const fx = Math.round(focus.x / texel) * texel, fz = Math.round(focus.z / texel) * texel;
      sun.target.position.set(fx, 0, fz);
      sun.position.set(fx + sunDir.x * 320, sunDir.y * 320, fz + sunDir.z * 320);
      (clouds.material as THREE.ShaderMaterial).uniforms.uTime!.value += dt;
      clouds.position.set(focus.x, 0, focus.z);
      flareHolder.position.set(focus.x + sunDir.x * 3000, sunDir.y * 3000, focus.z + sunDir.z * 3000);
    },
  };
}

function flareTex(kind: 'star' | 'glow' | 'ring'): THREE.Texture {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const m = 128;
  if (kind === 'ring') {
    const gr = g.createRadialGradient(m, m, 70, m, m, 120);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  } else {
    const gr = g.createRadialGradient(m, m, 0, m, m, 128);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(kind === 'star' ? 0.06 : 0.2, 'rgba(255,250,235,0.7)'); gr.addColorStop(1, 'rgba(255,240,220,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    if (kind === 'star') {
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 12; i++) {
        g.save(); g.translate(m, m); g.rotate((i / 12) * Math.PI + 0.2);
        const len = i % 3 === 0 ? 126 : 70;
        const sg = g.createLinearGradient(-len, 0, len, 0);
        sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,0.55)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = sg; g.fillRect(-len, -1.2, len * 2, 2.4); g.restore();
      }
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Himmel kräftiger und dunkler blau (wie im Zielbild statt milchig): Helligkeit runter, Sättigung rauf */
function deepen(mat: THREE.ShaderMaterial, gain: number) {
  mat.fragmentShader = mat.fragmentShader.replace('gl_FragColor = vec4( retColor, 1.0 );',
    `float l = dot(retColor, vec3(0.2126, 0.7152, 0.0722)); retColor = max(vec3(0.0), mix(vec3(l), retColor, 1.35)) * ${gain.toFixed(2)}; gl_FragColor = vec4( retColor, 1.0 );`);
  mat.needsUpdate = true;
}

function cloudLayer(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(3600, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide, fog: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */`varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */`
      varying vec3 vDir; uniform float uTime;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<6;i++){ v+=a*n(p); p=p*2.03+vec2(1.7,9.2); a*=.5; } return v; }
      void main(){
        if (vDir.y < 0.02) discard;
        vec2 uv = vDir.xz / (vDir.y + 0.12) * 1.6 + vec2(uTime*0.004, uTime*0.0015);
        // Haufenwolken: deutlichere Ballen mit hellen Kuppen und leicht grauer Unterseite (wie im Zielbild)
        float c = fbm(uv);
        float body = smoothstep(0.5, 0.72, c);
        float top = smoothstep(0.55, 0.95, fbm(uv * 1.9 + vec2(2.3, 7.1)));
        float horizon = smoothstep(0.02, 0.22, vDir.y);
        vec3 col = mix(vec3(0.72, 0.76, 0.84), vec3(1.0, 0.985, 0.96), 0.45 + 0.55 * top);
        gl_FragColor = vec4(col * 1.45, body * horizon * 0.95);
      }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.renderOrder = -1;
  m.frustumCulled = false;
  return m;
}
