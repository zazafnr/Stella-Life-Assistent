// Gras: ein Feld aus Halmen, das mit dem Spieler mitwandert (Raster ist fest, nur das Fenster verschiebt sich → kein Schwimmen).
// Höhe und Dichte kommen aus den gebackenen Feldern (terrain.ts). Wind im Vertex-Shader, Schatten über MeshStandardMaterial.
import * as THREE from 'three';
import type { Fields } from './terrain';
import { fieldTextures } from './terrain';

export interface Grass { mesh: THREE.Mesh; update(t: number, cam: THREE.Vector3): void; }

export function createGrass(f: Fields, count: number, radius: number): Grass {
  const { hTex, mTex, eTex, ext } = fieldTextures(f);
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
    uH: { value: hTex }, uM: { value: mTex }, uE: { value: eTex }, uExt: { value: ext },
  };
  const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.85, metalness: 0, envMapIntensity: 0.3 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aOff; uniform float uTime, uSide; uniform vec3 uCam; uniform sampler2D uH, uM, uE; uniform vec4 uExt;
        varying float vT; varying float vVar; varying float vShade; varying vec4 vEco; varying float vHue;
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
        vec4 eco = texture2D(uE, muv);
        float r2 = fract(aOff.w * 7.31), r3 = fract(aOff.z * 13.7 + aOff.w * 3.1);
        // Rasen kurz (gemäht, fleckig unterschiedlich), Wiese hoch und ungleichmäßig, Klee niedrig und dicht
        float lawnH = mix(0.06, 0.13, gh(floor(base*0.7))) * mix(0.7, 1.3, r2);
        float fieldH = mix(0.16, 0.44, r2 * r2) * mix(0.75, 1.15, gh(floor(base*0.3)));
        float tall = mix(lawnH, fieldH, eco.r);
        tall = mix(tall, tall * 0.6, eco.b * (1.0 - eco.r));
        tall *= keep;
        float wid = mix(mix(0.9, 1.6, r3), mix(0.7, 1.1, r3), eco.r);
        vec3 transformed = vec3(position.x * keep * wid, position.y * tall, 0.0); // ausgeblendete Halme ganz verschwinden lassen (sonst grüne Striche auf dem Pflaster)
        // Halme gebogen statt kerzengerade: zur Seite geneigt, nach oben stärker
        float bend = mix(0.06, 0.4, r3 * r3) * mix(1.0, 0.7, eco.r);
        transformed.z += position.y * position.y * tall * bend;
        transformed.y *= 1.0 - 0.18 * bend * position.y;
        float c = cos(rot), s = sin(rot);
        transformed.xz = mat2(c, -s, s, c) * transformed.xz;
        // Wind: Böen über das Feld
        float gust = sin(base.x*0.08 + uTime*1.3) * 0.5 + sin(base.y*0.11 - uTime*0.9) * 0.5;
        // Wind proportional zur Halmhöhe: Spitze weicht um 15–40 % der Höhe aus (vorher feste 20 cm → Halme lagen flach)
        float sway = (0.22 + gust*0.14) * position.y*position.y * tall;
        float wdir = 0.6;
        transformed.x += sway * cos(wdir) + sin(uTime*2.1 + aOff.w*20.0) * 0.06 * position.y * tall;
        transformed.z += sway * sin(wdir);
        transformed += vec3(base.x, h, base.y);
        vT = position.y; vVar = aOff.z; vShade = gh(floor(base*0.25)); vEco = eco; vHue = r3;
      `)
      .replace('#include <project_vertex>', `vec4 mvPosition = viewMatrix * vec4(transformed, 1.0); gl_Position = projectionMatrix * mvPosition;`)
      .replace('#include <worldpos_vertex>', `vec4 worldPosition = vec4(transformed, 1.0);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vT; varying float vVar; varying float vShade; varying vec4 vEco; varying float vHue;`)
      .replace('#include <color_fragment>', `
        // satter, natürlicher Rasen: dunkler Grund, Spitzen in leicht unterschiedlichen Grüntönen (einige gelblicher, einige bläulicher)
        vec3 root = vec3(0.045, 0.1, 0.022);
        vec3 tip = mix(vec3(0.1, 0.235, 0.045), vec3(0.145, 0.285, 0.055), vVar);
        tip = mix(tip, vec3(0.16, 0.24, 0.05), step(0.82, vHue) * 0.7);   // gelbgrüne Halme
        tip = mix(tip, vec3(0.06, 0.17, 0.06), step(vHue, 0.12) * 0.7);   // blaugrüne Halme
        tip = mix(tip, tip * 0.72, vShade * 0.5);
        // Klee: dunkler, bläulicher
        tip = mix(tip, vec3(0.05, 0.15, 0.05), vEco.b * 0.6);
        // Wiese: olivgrün, trockene Spitzen strohfarben
        vec3 fieldTip = mix(vec3(0.1, 0.23, 0.05), vec3(0.17, 0.26, 0.07), vHue);
        fieldTip = mix(fieldTip, vec3(0.32, 0.29, 0.12), step(0.86, vHue) * smoothstep(0.4, 0.8, vEco.a)); // vereinzelt trockene Halme
        tip = mix(tip, fieldTip, vEco.r);
        diffuseColor.rgb = mix(root, tip, smoothstep(0.0, 0.55, vT));
      `)
      // Halme leicht durchscheinend: Licht von hinten aufhellen
      .replace('#include <opaque_fragment>', `outgoingLight += diffuseColor.rgb * 0.12 * vT;\n#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'grass-v3';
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
