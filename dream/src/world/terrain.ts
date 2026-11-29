// Gelände: Höhenfeld (1 m Raster) und Belagsmaske werden einmal gebacken; Shader mischt Poly-Haven-Texturen.
import * as THREE from 'three';
import { BOUNDS, heightAt, surfaceAt, LAKE } from './layout';

const EXT = { minX: BOUNDS.minX - 60, maxX: BOUNDS.maxX + 60, minZ: BOUNDS.minZ - 60, maxZ: BOUNDS.maxZ + 60 };
const RES = 1; // Meter je Probe
const NX = Math.round((EXT.maxX - EXT.minX) / RES) + 1;
const NZ = Math.round((EXT.maxZ - EXT.minZ) / RES) + 1;

export interface Fields { height: Float32Array; mask: Uint8Array; }

const KIND = { grass: 0, street: 1, plaza: 2, path: 3, gravel: 4 } as const;

/** Felder backen (dauert ca. 1 s; läuft während der weißen Blende). In Etappen, damit die Seite nicht hängt. */
export async function bakeFields(onProgress: (p: number) => void): Promise<Fields> {
  const height = new Float32Array(NX * NZ);
  // Maske RGBA: R = befestigt, G = Belagsart*50, B = Uferzone, A = Grasdichte
  const mask = new Uint8Array(NX * NZ * 4);
  for (let j = 0; j < NZ; j++) {
    const z = EXT.minZ + j * RES;
    for (let i = 0; i < NX; i++) {
      const x = EXT.minX + i * RES;
      const k = j * NX + i;
      height[k] = heightAt(x, z);
      const s = surfaceAt(x, z);
      const ld = Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz);
      const shore = Math.max(0, Math.min(1, (1.11 - ld) / 0.09)); // Sandstreifen an der Wasserlinie
      mask[k * 4] = Math.round(s.paved * 255);
      mask[k * 4 + 1] = KIND[s.kind] * 50;
      mask[k * 4 + 2] = Math.round(shore * 255);
      const outside = x < BOUNDS.minX || x > BOUNDS.maxX || z < BOUNDS.minZ || z > BOUNDS.maxZ ? 0.6 : 1;
      mask[k * 4 + 3] = Math.round(Math.max(0, 1 - s.paved * 1.4 - shore * 1.2) * 255 * outside);
    }
    if (j % 40 === 0) { onProgress(j / NZ); await new Promise((r) => setTimeout(r, 0)); }
  }
  fields = { height, mask };
  return fields;
}

let fields: Fields | null = null;

/** Bodenhöhe (bilinear aus dem gebackenen Feld) */
export function ground(x: number, z: number): number {
  if (!fields) return heightAt(x, z);
  const fx = (x - EXT.minX) / RES, fz = (z - EXT.minZ) / RES;
  const i = Math.max(0, Math.min(NX - 2, Math.floor(fx))), j = Math.max(0, Math.min(NZ - 2, Math.floor(fz)));
  const tx = Math.min(1, Math.max(0, fx - i)), tz = Math.min(1, Math.max(0, fz - j));
  const h = fields.height;
  const a = h[j * NX + i]!, b = h[j * NX + i + 1]!, c = h[(j + 1) * NX + i]!, d = h[(j + 1) * NX + i + 1]!;
  return (a * (1 - tx) + b * tx) * (1 - tz) + (c * (1 - tx) + d * tx) * tz;
}

export function grassDensity(x: number, z: number): number {
  if (!fields) return 0;
  const i = Math.round((x - EXT.minX) / RES), j = Math.round((z - EXT.minZ) / RES);
  if (i < 0 || j < 0 || i >= NX || j >= NZ) return 0;
  return fields.mask[(j * NX + i) * 4 + 3]! / 255;
}

export function fieldTextures(f: Fields) {
  const hTex = new THREE.DataTexture(f.height, NX, NZ, THREE.RedFormat, THREE.FloatType);
  hTex.magFilter = THREE.LinearFilter; hTex.minFilter = THREE.LinearFilter; hTex.needsUpdate = true;
  const mTex = new THREE.DataTexture(f.mask, NX, NZ, THREE.RGBAFormat, THREE.UnsignedByteType);
  mTex.magFilter = THREE.LinearFilter; mTex.minFilter = THREE.LinearFilter; mTex.needsUpdate = true;
  return { hTex, mTex, ext: new THREE.Vector4(EXT.minX, EXT.minZ, EXT.maxX - EXT.minX, EXT.maxZ - EXT.minZ) };
}

export async function createTerrain(f: Fields, tex: (name: string, srgb?: boolean) => THREE.Texture): Promise<THREE.Mesh> {
  const W = EXT.maxX - EXT.minX, D = EXT.maxZ - EXT.minZ;
  const geo = new THREE.PlaneGeometry(W, D, Math.round(W / 1.5), Math.round(D / 1.5));
  geo.rotateX(-Math.PI / 2);
  geo.translate(EXT.minX + W / 2, 0, EXT.minZ + D / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) pos.setY(i, ground(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();

  const { mTex, ext } = fieldTextures(f);
  const T = (n: string, srgb: boolean) => { const t = tex(n, srgb); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
  const maps = {
    gD: T('grass_diff', true), gN: T('grass_nor', false),
    pD: T('plaza_diff', true), pN: T('plaza_nor', false),
    sD: T('street_diff', true), sN: T('street_nor', false),
    vD: T('gravel_diff', true), vN: T('gravel_nor', false),
    dD: T('dirt_diff', true),
  };

  const mat = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, envMapIntensity: 0.45 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, {
      uMask: { value: mTex }, uExt: { value: ext },
      ...Object.fromEntries(Object.entries(maps).map(([k, v]) => [k, { value: v }])),
    });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vW; uniform sampler2D uMask; uniform vec4 uExt;
        uniform sampler2D gD,gN,pD,pN,sD,sN,vD,vN,dD;
        float hh(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1)))*45758.5); }
        float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x), mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x), f.y); }
        vec4 terrMix; vec3 terrN; float terrRough;
        // große helle Steinplatten im Läuferverband (Plätze, Fußwege), wie im Zielbild
        vec3 slabs(vec2 p, float sx, float sy, vec3 base, out float joint){
          vec2 q = vec2(p.x/sx, p.y/sy);
          float row = floor(q.y); q.x += mod(row, 2.0) * 0.5;
          vec2 c = floor(q), f = fract(q);
          float e = min(min(f.x, 1.0-f.x)*sx, min(f.y, 1.0-f.y)*sy);
          joint = 1.0 - smoothstep(0.006, 0.02, e);
          float t = hh(c + row*3.1);
          return base * (0.9 + 0.17*t) * mix(vec3(1.0), vec3(1.02,0.99,0.95), hh(c*1.7));
        }
        void terrain(){
          vec2 muv = (vW.xz - uExt.xy) / uExt.zw;
          vec4 m = texture2D(uMask, muv);
          float paved = smoothstep(0.15, 0.85, m.r);
          float kind = m.g * 255.0 / 50.0;
          float macro = vn(vW.xz*0.03)*0.6 + vn(vW.xz*0.11)*0.4;
          // Gras: zwei Maßstäbe gegen Kachelmuster
          vec2 g1 = vW.xz/6.0, g2 = vW.xz/17.0 + 0.37;
          vec3 grass = mix(texture2D(gD,g1).rgb, texture2D(gD,g2).rgb, 0.45);
          grass *= mix(vec3(0.62,0.95,0.5), vec3(0.8,1.1,0.6), macro);
          vec3 gnor = normalize(mix(texture2D(gN,g1).xyz, texture2D(gN,g2).xyz, 0.5)*2.0-1.0);
          vec3 dirt = texture2D(dD, vW.xz/3.0).rgb;
          // heller warmer Sand, zum Wasser hin nass und dunkler
          vec3 sand = mix(vec3(0.74,0.64,0.48), vec3(0.42,0.36,0.27), smoothstep(0.55, 1.0, m.b)) * (0.75 + dirt * 0.5);
          vec3 col = mix(grass, sand, smoothstep(0.05, 0.45, m.b));
          vec3 nor = gnor; float rough = 0.95;
          vec3 pcol; vec3 pnor; float prough;
          if (kind < 3.5) {
            // Straßen gibt es 2126 nur für Fußgänger (Autos fliegen): große dunklere Platten; Plätze hell; Wege kleinteiliger
            float j; float sm = kind < 1.5 ? 1.5 : kind < 2.5 ? 1.0 : 0.6;
            vec3 base = kind < 1.5 ? vec3(0.4,0.37,0.33) : kind < 2.5 ? vec3(0.56,0.51,0.45) : vec3(0.52,0.47,0.41);
            pcol = slabs(vW.xz, 1.6*sm, 0.8*sm, base, j);
            float grain = dot(texture2D(pD, vW.xz/1.4).rgb, vec3(0.333));
            pcol *= 0.86 + 0.3*grain;
            pcol = mix(pcol, pcol*0.45, j);
            pcol *= 0.94 + 0.1*macro;
            pnor = normalize(mix(vec3(0.0,0.0,1.0), texture2D(pN, vW.xz/1.4).xyz*2.0-1.0, 0.18));
            prough = mix(0.72, 0.95, j);
          }
          else { vec2 uv = vW.xz/2.5; pcol = texture2D(vD,uv).rgb*vec3(0.6,0.54,0.45); pnor = texture2D(vN,uv).xyz*2.0-1.0; prough = 0.92; }
          col = mix(col, pcol, paved);
          nor = normalize(mix(nor, normalize(pnor), paved));
          rough = mix(rough, prough, paved);
          terrMix = vec4(col, 1.0); terrN = nor; terrRough = rough;
        }`)
      .replace('#include <map_fragment>', 'terrain();\ndiffuseColor.rgb *= terrMix.rgb;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = terrRough;')
      .replace('#include <normal_fragment_maps>', `{
          // Tangentenraum ≈ Welt-xz auf flachem Gelände
          vec3 t = normalize(cross(normal, vec3(0.0,0.0,1.0)));
          vec3 b = normalize(cross(t, normal));
          vec3 nw = normalize(t*terrN.x*0.9 + b*terrN.y*0.9 + normal*terrN.z);
          normal = nw;
        }`);
  };
  mat.customProgramCacheKey = () => 'terrain-v3';
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'terrain';
  return mesh;
}
