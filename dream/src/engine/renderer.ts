// Renderer mit Nachbearbeitung: Ambient Occlusion (N8AO), Bloom, AgX-Tonemapping, SMAA, Vignette, leichte Farbkorrektur.
import * as THREE from 'three';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, ToneMappingEffect, ToneMappingMode, SMAAEffect, SMAAPreset, VignetteEffect, HueSaturationEffect, BrightnessContrastEffect } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';

export type Quality = 'high' | 'medium';

export interface Gfx {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  composer: EffectComposer;
  quality: Quality;
  setQuality(q: Quality): void;
  resize(): void;
  render(dt: number): void;
}

export function createGfx(canvas: HTMLCanvasElement): Gfx {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, stencil: false, depth: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.info.autoReset = true;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.06, 2600);

  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 0 });
  composer.addPass(new RenderPass(scene, camera));
  const ao = new N8AOPostPass(scene, camera, innerWidth, innerHeight);
  ao.configuration.aoRadius = 1.6;
  ao.configuration.distanceFalloff = 0.6;
  ao.configuration.intensity = 2.2;
  ao.configuration.color = new THREE.Color(0x1a1420);
  ao.configuration.halfRes = true;
  ao.configuration.gammaCorrection = false;
  ao.setQualityMode('Medium');
  composer.addPass(ao);

  const bloom = new BloomEffect({ intensity: 0.55, luminanceThreshold: 0.82, luminanceSmoothing: 0.25, mipmapBlur: true, radius: 0.72 });
  const tone = new ToneMappingEffect({ mode: ToneMappingMode.AGX });
  const grade = new HueSaturationEffect({ saturation: 0.12, hue: 0 });
  const contrast = new BrightnessContrastEffect({ brightness: 0.0, contrast: 0.06 });
  const vignette = new VignetteEffect({ offset: 0.32, darkness: 0.42 });
  const smaa = new SMAAEffect({ preset: SMAAPreset.HIGH });
  composer.addPass(new EffectPass(camera, bloom, tone, grade, contrast, vignette));
  composer.addPass(new EffectPass(camera, smaa));

  let quality: Quality = 'high';
  const gfx: Gfx = {
    renderer, scene, camera, composer, quality,
    setQuality(q) {
      quality = q; gfx.quality = q;
      const dpr = q === 'high' ? Math.min(devicePixelRatio, 1.5) : 1;
      renderer.setPixelRatio(dpr);
      ao.setQualityMode(q === 'high' ? 'Medium' : 'Performance');
      gfx.resize();
    },
    resize() {
      const w = innerWidth, h = innerHeight;
      renderer.setSize(w, h, false);
      composer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    },
    render(dt) { composer.render(dt); },
  };
  gfx.setQuality('high');
  return gfx;
}
