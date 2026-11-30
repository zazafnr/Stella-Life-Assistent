// Renderer mit Nachbearbeitung: Ambient Occlusion (N8AO), Bloom, AgX-Tonemapping, SMAA, Vignette, leichte Farbkorrektur.
import * as THREE from 'three';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, ToneMappingEffect, ToneMappingMode, SMAAEffect, SMAAPreset, VignetteEffect, HueSaturationEffect, BrightnessContrastEffect } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';

export type Quality = 'high' | 'medium' | 'low';

export interface Gfx {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  composer: EffectComposer;
  quality: Quality;
  setQuality(q: Quality): void;
  onQuality?: (q: Quality) => void;
  /** Name der Grafikkarte laut Browser; software = zeichnet ohne GPU */
  gpu: { name: string; software: boolean };
  resize(): void;
  render(dt: number): void;
}

export function createGfx(canvas: HTMLCanvasElement): Gfx {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, stencil: false, depth: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // Sonne steht still: Schattenkarte nur jedes zweite Bild neu (bewegte Figuren höchstens ein Bild verzögert)
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  let frame = 0;
  renderer.info.autoReset = true;

  const scene = new THREE.Scene();
  // Größe der Bühne (die Welt füllt nicht das ganze Fenster, siehe ui/overlay.ts)
  const size = () => ({ w: canvas.clientWidth || innerWidth, h: canvas.clientHeight || innerHeight });
  const camera = new THREE.PerspectiveCamera(60, size().w / size().h, 0.06, 4200);
  camera.layers.enable(1); // Gras liegt auf Ebene 1 (nicht gespiegelt)
  camera.layers.enable(2); // Menschen, Autos, Kleinkram: Ebene 2 (Schatten ja, Seespiegelung nein)

  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 0 });
  composer.addPass(new RenderPass(scene, camera));
  const ao = new N8AOPostPass(scene, camera, size().w, size().h);
  ao.configuration.aoRadius = 1.6;
  ao.configuration.distanceFalloff = 0.6;
  ao.configuration.intensity = 2.2;
  ao.configuration.color = new THREE.Color(0x1a1420);
  ao.configuration.halfRes = true;
  ao.configuration.gammaCorrection = false;
  // durchsichtige Teile (Glasgeländer) nicht extra zeichnen: kostete ~40 % der Bildzeit, sichtbar kein Unterschied
  (ao.configuration as unknown as { transparencyAware: boolean }).transparencyAware = false;
  ao.setQualityMode('Medium');
  composer.addPass(ao);

  const bloom = new BloomEffect({ intensity: 0.75, luminanceThreshold: 0.78, luminanceSmoothing: 0.25, mipmapBlur: true, radius: 0.75 });
  const tone = new ToneMappingEffect({ mode: ToneMappingMode.AGX });
  const grade = new HueSaturationEffect({ saturation: 0.26, hue: 0 });
  const contrast = new BrightnessContrastEffect({ brightness: 0.0, contrast: 0.14 });
  const vignette = new VignetteEffect({ offset: 0.32, darkness: 0.42 });
  const smaa = new SMAAEffect({ preset: SMAAPreset.HIGH });
  composer.addPass(new EffectPass(camera, bloom, tone, grade, contrast, vignette));
  composer.addPass(new EffectPass(camera, smaa));

  let quality: Quality = 'high';
  const gfx: Gfx = {
    renderer, scene, camera, composer, quality, gpu: detectGpu(renderer),
    setQuality(q) {
      quality = q; gfx.quality = q;
      // 4K-Bildschirme nicht in voller Auflösung: höchstens ~2,2 Mio. Pixel bei „high“
      const fit = Math.sqrt(2_200_000 / (size().w * size().h));
      const dpr = q === 'high' ? Math.min(devicePixelRatio, 1.5, fit) : q === 'medium' ? Math.min(1, fit * 0.85) : Math.min(0.75, fit * 0.7);
      renderer.setPixelRatio(dpr);
      ao.enabled = q !== 'low';
      ao.setQualityMode(q === 'high' ? 'Medium' : 'Performance');
      gfx.onQuality?.(q);
      renderer.shadowMap.needsUpdate = true;
      gfx.resize();
    },
    resize() {
      const { w, h } = size();
      if (w < 2 || h < 2) return; // Fenster kurz ohne Größe (Tab im Hintergrund): später erneut
      renderer.setSize(w, h, false);
      composer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    },
    render(dt) { if (frame++ % 2 === 0) renderer.shadowMap.needsUpdate = true; composer.render(dt); },
  };
  gfx.setQuality('high');
  return gfx;
}

function detectGpu(r: THREE.WebGLRenderer): { name: string; software: boolean } {
  const gl = r.getContext();
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  return { name, software: /swiftshader|llvmpipe|software|basic render|microsoft basic/i.test(name) };
}
