// Gras: ein Feld aus Halmen, das mit dem Spieler mitwandert (Raster ist fest, nur das Fenster verschiebt sich → kein Schwimmen).
// Höhe und Dichte kommen aus den gebackenen Feldern (terrain.ts). Wind im Vertex-Shader, Schatten über MeshStandardMaterial.
import * as THREE from 'three';
import type { Fields } from './terrain';
import { fieldTextures } from './terrain';

export interface Grass { mesh: THREE.Mesh; update(t: number, cam: THREE.Vector3): void; }

export function createGrass(f: Fields, count: number, radius: number): Grass {
  const { hTex, mTex, ext } = fieldTextures(f);
  // ein Halm: 4 Segmente, oben spitz
  const seg = 4, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, w = 0.021 * (1 - t * 0.85);
    pos.push(-w, t, 0, w, t, 0);
    uv.push(0, t, 1, t);
  }
  for (let i = 0; i < seg; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const blade = new THREE.InstancedBufferGeometry();
  blade.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  blade.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  blade.setAttribute('normal', new THREE.Float32BufferAttribute(new Array((seg + 1) * 2 * 3).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  blade.setIndex(idx);
  // Instanzen: zufällige Positionen im Quadrat [-R, R]², Zufallswerte für Größe, Drehung, Farbe
  const side = radius * 2;
  const offs = new Float32Array(count * 4);
  let seed = 1234567;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < count; i++) {
    offs[i * 4] = (rnd() - 0.5) * side;
    offs[i * 4 + 1] = (rnd() - 0.5) * side;
    offs[i * 4 + 2] = rnd();
    offs[i * 4 + 3] = rnd();
  }
  blade.setAttribute('aOff', new THREE.InstancedBufferAttribute(offs, 4));
  blade.instanceCount = count;
  blade.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);

  const uniforms = {
    uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uSide: { value: side },
    uH: { value: hTex }, uM: { value: mTex }, uExt: { value: ext },
  };
  const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.85, metalness: 0, envMapIntensity: 0.3 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aOff; uniform float uTime, uSide; uniform vec3 uCam; uniform sampler2D uH, uM; uniform vec4 uExt;
        varying float vT; varying float vVar; varying float vShade;
        float gh(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }`)
      .replace('#include <begin_vertex>', `
        // Instanz in das Fenster um die Kamera falten
        vec2 o = aOff.xy;
        vec2 base = uCam.xz + mod(o - uCam.xz + uSide*0.5, uSide) - uSide*0.5;
        vec2 muv = (base - uExt.xy) / uExt.zw;
        vec4 m = texture2D(uM, muv);
        float dens = m.a;
        float dist = length(base - uCam.xz);
        float fade = 1.0 - smoothstep(uSide*0.32, uSide*0.5, dist);
        float keep = step(aOff.z, dens * fade * 1.05);
        float h = texture2D(uH, muv).r;
        float rot = aOff.w * 6.2831;
        // gepflegter Rasen 2126: kurz und gleichmäßig dicht
        float tall = mix(0.075, 0.14, gh(floor(base*0.7))) * mix(0.8, 1.15, fract(aOff.w*7.31)) * keep;
        vec3 transformed = vec3(position.x * keep, position.y * tall, 0.0); // ausgeblendete Halme ganz verschwinden lassen (sonst grüne Striche auf dem Pflaster)
        float c = cos(rot), s = sin(rot);
        transformed.xz = mat2(c, -s, s, c) * transformed.xz;
        // Wind: Böen über das Feld
        float gust = sin(base.x*0.08 + uTime*1.3) * 0.5 + sin(base.y*0.11 - uTime*0.9) * 0.5;
        float sway = (0.12 + gust*0.12) * position.y*position.y;
        transformed.x += sway * 0.8 + sin(uTime*2.1 + aOff.w*20.0) * 0.03 * position.y;
        transformed.z += sway * 0.4;
        transformed += vec3(base.x, h, base.y);
        vT = position.y; vVar = aOff.z; vShade = gh(floor(base*0.25));
      `)
      .replace('#include <project_vertex>', `vec4 mvPosition = viewMatrix * vec4(transformed, 1.0); gl_Position = projectionMatrix * mvPosition;`)
      .replace('#include <worldpos_vertex>', `vec4 worldPosition = vec4(transformed, 1.0);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vT; varying float vVar; varying float vShade;`)
      .replace('#include <color_fragment>', `
        // gepflegter, sattgrüner Rasen: helle Wurzeln (kein dunkles Flimmern), wenig Farbstreuung
        vec3 root = vec3(0.09, 0.22, 0.05);
        vec3 tip = mix(vec3(0.2, 0.5, 0.1), vec3(0.27, 0.58, 0.12), vVar);
        tip = mix(tip, vec3(0.17, 0.44, 0.09), vShade*0.4);
        diffuseColor.rgb = mix(root, tip, smoothstep(0.0, 0.7, vT));
      `)
      // Halme leicht durchscheinend: Licht von hinten aufhellen
      .replace('#include <opaque_fragment>', `outgoingLight += diffuseColor.rgb * 0.12 * vT;\n#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'grass-v2';
  const mesh = new THREE.Mesh(blade, mat);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.name = 'grass';
  // Ebene 1: nicht in der See-Spiegelung (deren Kamera sieht nur Ebene 0)
  mesh.layers.set(1);
  return {
    mesh,
    update(t, cam) { uniforms.uTime.value = t; uniforms.uCam.value.copy(cam); },
  };
}
