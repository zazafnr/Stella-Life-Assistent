// Gras: ein Feld aus Halmbüscheln, das mit dem Spieler mitwandert (Raster ist fest, nur das Fenster verschiebt sich → kein Schwimmen).
// Ein Büschel = drei dünne, gebogene Halme mit eigener Höhe, Neigung und Drehung. Runde Schattierung (Normale quer über den Halm
// gekippt), Farbverlauf mit weicher Bodenverschattung, Durchscheinen im Gegenlicht. Höhe und Dichte aus den gebackenen Feldern
// (terrain.ts): Rasen kurz und dicht, Wiese hoch, Klee niedrig.
import * as THREE from 'three';
import type { Fields } from './terrain';
import { fieldTextures } from './terrain';

export interface Grass { mesh: THREE.Mesh; update(t: number, cam: THREE.Vector3): void; }

const BLADES = 3, SEG = 3;

export function createGrass(f: Fields, count: number, radius: number): Grass {
  const { hTex, mTex, eTex, ext } = fieldTextures(f);
  // Geometrie eines Büschels: je Halm (SEG+1) Zeilen × 2 Ecken; aBlade = (Versatz x, Versatz z, Halm-Nr.), uv = (Seite 0/1, Höhe 0..1)
  const pos: number[] = [], uv: number[] = [], bl: number[] = [], idx: number[] = [];
  const off = [[0, 0], [0.035, 0.02], [-0.025, 0.03]];
  for (let b = 0; b < BLADES; b++) {
    const base = pos.length / 3;
    for (let i = 0; i <= SEG; i++) {
      const t = i / SEG;
      for (const sx of [0, 1]) { pos.push(0, t, 0); uv.push(sx, t); bl.push(off[b]![0]!, off[b]![1]!, b); }
    }
    for (let i = 0; i < SEG; i++) { const a = base + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('aBlade', new THREE.Float32BufferAttribute(bl, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geo.setIndex(idx);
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
  geo.setAttribute('aOff', new THREE.InstancedBufferAttribute(offs, 4));
  geo.instanceCount = count;
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);

  const uniforms = {
    uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uSide: { value: side },
    uH: { value: hTex }, uM: { value: mTex }, uE: { value: eTex }, uExt: { value: ext },
  };
  const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.62, metalness: 0, envMapIntensity: 0.3 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aOff; attribute vec3 aBlade; uniform float uTime, uSide; uniform vec3 uCam; uniform sampler2D uH, uM, uE; uniform vec4 uExt;
        varying float vT; varying float vVar; varying float vShade; varying vec4 vEco; varying float vHue; varying float vSide;
        float gh(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
        vec3 gPos; vec3 gNor;`)
      .replace('#include <beginnormal_vertex>', `
        // Büschel in das Fenster um die Kamera falten
        vec2 o = aOff.xy;
        vec2 base = uCam.xz + mod(o - uCam.xz + uSide*0.5, uSide) - uSide*0.5;
        vec2 muv = (base - uExt.xy) / uExt.zw;
        vec4 m = texture2D(uM, muv);
        vec4 eco = texture2D(uE, muv);
        float dist = length(base - uCam.xz);
        float fade = 1.0 - smoothstep(uSide*0.3, uSide*0.5, dist);
        float keep = step(aOff.z, m.a * fade * 1.05);
        float h = texture2D(uH, muv).r;
        // je Halm eigene Zufallswerte
        float bi = aBlade.z;
        float r1 = fract(aOff.w * 7.31 + bi * 0.618), r2 = fract(aOff.z * 13.7 + aOff.w * 3.1 + bi * 0.37), r3 = fract(aOff.w * 29.3 + bi * 0.83);
        float lawnH = mix(0.07, 0.15, gh(floor(base*0.7))) * mix(0.65, 1.25, r1);
        float fieldH = mix(0.16, 0.46, r1 * r1) * mix(0.75, 1.15, gh(floor(base*0.3)));
        float tall = mix(lawnH, fieldH, eco.r);
        tall = mix(tall, tall * 0.55, eco.b * (1.0 - eco.r));
        tall *= keep * mix(0.7, 1.0, fade);
        // Halmbreite: unten schmal-gleichmäßig, oben spitz (kein Dreieck)
        float t = position.y;
        float w = mix(0.009, 0.0145, r2) * mix(1.0, 0.8, eco.r) * (1.0 - smoothstep(0.45, 1.0, t)) + 0.0006;
        float sx = uv.x * 2.0 - 1.0;
        // Biegung: nach vorn geneigt, nach oben stärker, plus Wind
        float lean = mix(0.15, 0.85, r3 * r3);
        float gust = sin(base.x*0.08 + uTime*1.3) * 0.5 + sin(base.y*0.11 - uTime*0.9) * 0.5;
        float bend = lean + (0.25 + gust * 0.18) * mix(1.0, 1.3, eco.r) + sin(uTime*2.3 + aOff.w*40.0 + bi) * 0.05;
        float ang = bend * t;                       // Biegewinkel entlang des Halms
        // Halm in seiner Ebene: y hoch, z nach vorn (gebogen), x quer
        float L = tall;
        vec3 p = vec3(sx * w, L * t * cos(ang * 0.6), L * t * sin(ang * 0.6));
        // Normale: Halmfläche (zeigt nach −z/+y), quer gerundet
        vec3 nb = normalize(vec3(sx * 0.55, sin(ang * 0.6) + 0.35, -cos(ang * 0.6)));
        float rot = (aOff.w + bi * 0.29) * 6.2831;
        float c = cos(rot), s = sin(rot);
        mat2 R = mat2(c, -s, s, c);
        p.xz = R * p.xz; nb.xz = R * nb.xz;
        // Wind schiebt alle Halme in dieselbe Richtung
        float wind = (0.05 + gust * 0.04) * t * t * L * 3.0;
        p.x += wind * 0.8; p.z += wind * 0.6;
        gPos = vec3(base.x + aBlade.x, h, base.y + aBlade.y) + p;
        gNor = normalize(mix(vec3(0.0, 1.0, 0.0), nb, 0.55));
        vec3 objectNormal = gNor;
        vT = t; vVar = r1; vShade = gh(floor(base*0.25)); vEco = eco; vHue = r2; vSide = sx;
      `)
      .replace('#include <begin_vertex>', 'vec3 transformed = gPos;')
      .replace('#include <project_vertex>', `vec4 mvPosition = viewMatrix * vec4(transformed, 1.0); gl_Position = projectionMatrix * mvPosition;`)
      .replace('#include <worldpos_vertex>', `vec4 worldPosition = vec4(transformed, 1.0);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vT; varying float vVar; varying float vShade; varying vec4 vEco; varying float vHue; varying float vSide;`)
      .replace('#include <color_fragment>', `
        // Farbe: satter Rasen, Spitzen heller, Grund weich verschattet (nicht schwarz); jeder Halm etwas anders
        vec3 tip = mix(vec3(0.11, 0.25, 0.05), vec3(0.16, 0.31, 0.06), vVar);
        tip = mix(tip, vec3(0.19, 0.29, 0.07), step(0.84, vHue) * 0.6);    // gelbgrüne Halme
        tip = mix(tip, vec3(0.07, 0.2, 0.07), step(vHue, 0.12) * 0.6);     // blaugrüne Halme
        tip = mix(tip, tip * 0.78, vShade * 0.45);
        tip = mix(tip, vec3(0.06, 0.17, 0.06), vEco.b * 0.55);              // Klee
        vec3 fieldTip = mix(vec3(0.12, 0.25, 0.06), vec3(0.19, 0.28, 0.08), vHue);
        fieldTip = mix(fieldTip, vec3(0.34, 0.31, 0.13), step(0.86, vHue) * smoothstep(0.4, 0.8, vEco.a));
        tip = mix(tip, fieldTip, vEco.r);
        vec3 root = tip * vec3(0.45, 0.5, 0.42);
        diffuseColor.rgb = mix(root, tip, smoothstep(0.0, 0.7, vT));
        // Mittelrippe etwas heller
        diffuseColor.rgb *= 1.0 + 0.12 * (1.0 - abs(vSide));
      `)
      // Halme durchscheinend: Licht von hinten / Himmel aufhellen
      .replace('#include <opaque_fragment>', `outgoingLight += diffuseColor.rgb * 0.18 * vT;\n#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'grass-v4';
  const mesh = new THREE.Mesh(geo, mat);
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
