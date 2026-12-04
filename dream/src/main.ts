// Einstieg der Traumwelt. Die Website lädt dieses Modul erst beim Klick aufs Portal (site-src/stella.js → import()).
import * as THREE from 'three';
import { createOverlay } from './ui/overlay';
import { Lids, tween, wait, blurPage, ease } from './ui/transitions';
import { installTitleCss, showTitle, hideTitle } from './ui/titles';
import { createGfx } from './engine/renderer';
import { Player } from './engine/player';
import { createSky } from './world/sky';
import { bakeFields, createTerrain } from './world/terrain';
import { createGrass } from './world/grass';
import { createFlowers } from './world/flowers';
import { createWater } from './world/water';
import { createTrees } from './world/trees';
import { createBuildings } from './world/buildings';
import { createStreets } from './world/streets';
import { createPlazas } from './world/plazas';
import { createSkyline } from './world/skyline';
import { STARTS } from './world/layout';
import { World } from './world/world';

export interface EnterOptions { district: 'park' | 'school'; base?: string; /** nur für Tests: ohne Übergänge */ fast?: boolean; onExit?: (reason: 'get-stella' | 'back') => void; }

const ASSETS = '/assets/dream';
let active = false;

export async function enter(opts: EnterOptions) {
  if (active) return;
  active = true;
  const base = opts.base ?? ASSETS;
  let exiting = false;
  let world: World | null = null;
  const exit = async (reason: 'get-stella' | 'back') => {
    if (exiting || !world) return;
    exiting = true;
    await world.leave();
    blurPage(0);
    active = false;
    opts.onExit?.(reason);
  };
  const ov = createOverlay(() => world?.openPhone(), () => world?.openPhone());
  const lids = new Lids(ov.lids);
  lids.draw(1); // Augen offen, solange man noch die Website sieht
  installTitleCss();
  history.pushState({ dream: true }, '', '#dream');

  let shown = Promise.resolve(); // Mindestdauer des Ladebildschirms, damit man ihn auch genießen kann
  if (!opts.fast) {
    ov.canvas.style.visibility = 'hidden';
    // 1) Einschlafen: die Website verschwimmt etwas …
    await tween(1500, (t) => blurPage(t * 0.5, 0.12), ease.inOut);
    await wait(250);
    // … die Augen werden schwer: fallen zu, gehen kurz noch einmal auf, dann zu
    await tween(900, (t) => lids.draw(1 - t * 0.6), ease.inOut);
    await tween(450, (t) => lids.draw(0.4 + t * 0.22), ease.out);
    await tween(1000, (t) => lids.draw(0.62 * (1 - t)), ease.in);
    await wait(350);
    // 2) Der Traum beginnt: Nachthimmel mit Wolken und Sternschnuppen, „Starting to sleep“
    ov.sleep.start();
    await tween(1400, (t) => { ov.sleep.el.style.opacity = String(t); }, ease.inOut);
    ov.framed(true); // dahinter schon der schwarze Rahmen mit EVOLSIOR-Leisten
    shown = wait(4500);
  }

  // Laden, während der Ladebildschirm läuft
  const gfx = createGfx(ov.canvas);
  const loader = new THREE.TextureLoader();
  const tex = (name: string, srgb = true) => { const t = loader.load(`${base}/tex/${name}.webp`); if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  await wait(30);
  const fields = await bakeFields((p) => ov.setProgress(p * 0.4));
  const sky = createSky(gfx.scene, gfx.renderer);
  const terrain = await createTerrain(fields, tex);
  // Boden nur schwach vom (blauen) Himmel beleuchten: eigene Umgebungstextur, sonst gilt die volle Szenen-Stärke
  (terrain.material as THREE.MeshStandardMaterial).envMap = gfx.scene.environment;
  (terrain.material as THREE.MeshStandardMaterial).envMapIntensity = 0.38;
  gfx.scene.add(terrain);
  ov.setProgress(0.5);
  const grass = createGrass(fields, 240_000, 32);
  (grass.mesh.material as THREE.MeshStandardMaterial).envMap = gfx.scene.environment;
  (grass.mesh.material as THREE.MeshStandardMaterial).envMapIntensity = 0.45;
  gfx.scene.add(grass.mesh);
  const flowers = createFlowers(fields, 34_000, 30);
  for (const m of flowers.group.children) (m as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>).material.envMap = gfx.scene.environment;
  gfx.scene.add(flowers.group);
  gfx.scene.add(createWater(sky.sunDir, true));
  const trees = createTrees();
  gfx.scene.add(trees.group);
  ov.setProgress(0.6);
  gfx.scene.add(createBuildings());
  const streets = createStreets();
  gfx.scene.add(streets.group);
  const plazas = createPlazas();
  gfx.scene.add(plazas.group);
  gfx.scene.add(createSkyline());
  ov.setProgress(0.7);

  // Qualitätsstufe: Schattenauflösung und Grasdichte mitziehen
  gfx.onQuality = (q) => {
    const size = q === 'high' ? 4096 : 2048;
    if (sky.sun.shadow.mapSize.x !== size) { sky.sun.shadow.mapSize.set(size, size); sky.sun.shadow.map?.dispose(); (sky.sun.shadow as { map: unknown }).map = null; }
    (grass.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = q === 'low' ? 80_000 : q === 'medium' ? 150_000 : 240_000;
    ((flowers.group.children[0] as THREE.Mesh).geometry as THREE.InstancedBufferGeometry).instanceCount = q === 'low' ? 10_000 : q === 'medium' ? 20_000 : 34_000;
  };
  if (/[?&]q=(low|medium|high)/.test(location.search)) gfx.setQuality(location.search.match(/[?&]q=(low|medium|high)/)![1] as 'low');

  const player = new Player(gfx.camera, ov.canvas);
  player.dynamic.push(...trees.colliders, ...streets.colliders, ...plazas.colliders);
  const start = STARTS[opts.district];
  player.pos.set(start.x, 0, start.z);
  player.yaw = start.yaw;

  world = new World({ gfx, ov, lids, player, sky, grass, flowers, trees, streets, base, district: opts.district, exit });
  (window as unknown as { __dreamDebug?: unknown }).__dreamDebug = { world, player, gfx, THREE };
  await world.load((p) => ov.setProgress(0.7 + p * 0.3));
  // Shader vorkompilieren, damit der erste Blick nicht ruckelt
  player.update(0);
  gfx.renderer.compile(gfx.scene, gfx.camera);
  world.start();
  await shown;
  if (opts.fast) { ov.framed(true); ov.white.style.display = 'none'; ov.load.style.opacity = '0'; lids.draw(1); ov.hud.style.opacity = '1'; player.enabled = true; world.audio.fadeIn(1); }
  else await wake();

  async function wake() {
    const w = world!;
    await wait(400);
    // 3) Aufwachen: Augen zu (dunkel-warm), Weiß weg, Lider öffnen sich langsam, Bild noch verschwommen
    lids.draw(0);
    ov.canvas.style.visibility = '';
    ov.load.style.opacity = '0';
    await tween(1800, (t) => { ov.sleep.el.style.opacity = String(1 - t); }, ease.inOut);
    ov.sleep.stop();
    const blur = (px: number) => { ov.canvas.style.filter = px > 0.05 ? `blur(${px.toFixed(2)}px) saturate(${(1 - px / 60).toFixed(2)}) brightness(${(1 + px / 50).toFixed(2)})` : ''; };
    blur(22);
    w.audio.fadeIn(6);
    await wait(500);
    await tween(1500, (t) => lids.draw(t * 0.32), ease.sine);
    await tween(450, (t) => lids.draw(0.32 * (1 - t)), ease.in);
    await wait(250);
    // Augen öffnen sich, das Bild bleibt noch weich
    const soften = tween(3200, (t) => blur(22 - 15 * t), ease.out);
    await tween(1300, (t) => lids.draw(t * 0.62), ease.sine);
    await wait(400);
    await tween(220, (t) => lids.draw(0.62 * (1 - t)), ease.in);
    await tween(1600, (t) => lids.draw(t), ease.out);
    await soften;

    // 4) Begrüßung: drei Schriftzüge, beim letzten zieht eine riesige Sternschnuppe vorbei. Klick/Taste überspringt.
    let skipped = false;
    let onSkip = () => {};
    const skipP = new Promise<void>((r) => { onSkip = r; });
    const skip = () => { skipped = true; onSkip(); };
    addEventListener('pointerdown', skip, { once: true });
    addEventListener('keydown', skip, { once: true });
    ov.skip.style.opacity = '1';
    const hold = (ms: number) => Promise.race([wait(ms), skipP]);
    const line = async (text: string, size: 'big' | 'mid', ms: number, by?: string, during?: () => void) => {
      if (skipped) return;
      const t = showTitle(ov.titles, text, size, by);
      during?.();
      await Promise.race([t.done, skipP]);
      await hold(ms);
      hideTitle(t.el);
      await hold(700);
    };
    await line('Welcome to 2126', 'big', 1700);
    await line(opts.district === 'school' ? 'Walk up to students to find out what Stella can do' : 'Walk up to people to find out what Stella can do', 'mid', 2300);
    await line('Enjoy your dream', 'big', 2600, 'by EVOLSIOR', () => {
      w.stars.spawnSky(gfx.camera);
      w.audio.sparkle(gfx.camera.position.clone().add(gfx.camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(6)));
    });
    removeEventListener('pointerdown', skip); removeEventListener('keydown', skip);
    ov.skip.style.opacity = '0';
    for (const el of Array.from(ov.titles.children) as HTMLElement[]) hideTitle(el);
    // 5) jetzt wird alles klar
    await tween(skipped ? 600 : 1800, (t) => blur(7 * (1 - t)), ease.inOut);
    blur(0);
    ov.hud.style.opacity = '1';
    ov.cross.style.opacity = '1';
    player.enabled = true;
    w.showClickHint();
  }
  let reason: 'get-stella' | 'back' = 'back';
  addEventListener('popstate', function onPop() { removeEventListener('popstate', onPop); void exit(reason); });
  world.onGetStella = () => {
    reason = 'get-stella';
    if (history.state && (history.state as { dream?: boolean }).dream) history.back(); else void exit(reason);
  };
}

export { World };
