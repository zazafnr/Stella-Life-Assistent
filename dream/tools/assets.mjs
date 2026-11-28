// Holt freie Assets nach site/public/assets/dream/ und schreibt die Lizenzliste (CREDITS.txt).
//  node tools/assets.mjs textures   – Poly-Haven-Texturen (CC0)
//  node tools/assets.mjs people     – Microsoft-Rocketbox-Figuren als GLB (MIT), Spiegel auf Hugging Face
// Bereits vorhandene Dateien werden übersprungen.
import { mkdirSync, existsSync, writeFileSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';


const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '..', '..', 'site', 'public', 'assets', 'dream');

const TEXTURES = {
  grass: 'aerial_grass_rock',
  plaza: 'patterned_paving_02',
  street: 'concrete_floor_02',
  gravel: 'gravel_floor_02',
  dirt: 'park_dirt',
};

// Figuren der Besetzung (people.ts ordnet sie den Rollen zu) und Tiere
export const PEOPLE = [
  ...range('female-adult', 17), ...range('male-adult', 21), ...range('female-child', 2), ...range('male-child', 2),
  'business-female-01', 'business-female-02', 'business-female-03', 'business-female-04', 'business-male-01', 'business-male-02', 'business-male-03', 'business-male-04',
  'construction-male-01', 'construction-female-01', 'delivery-male-01', 'gardener-male-01', 'medical-female-01', 'medical-female-02', 'chef-female-01',
  'sports-female-01', 'sports-female-02', 'sports-male-01', 'sports-male-02', 'female-party-01', 'female-party-02',
];
export const ANIMALS = ['dog-beagle-01', 'dog-germanshepard-01', 'bird-duck-female-01', 'bird-duck-male-01', 'bird-sparrow-01', 'bird-goose-white-01'];

function range(p, n) { return Array.from({ length: n }, (_, i) => `${p}-${String(i + 1).padStart(2, '0')}`); }

async function fetchTo(url, file) {
  if (existsSync(file)) return false;
  mkdirSync(dirname(file), { recursive: true });
  for (let i = 0; i < 6; i++) {
    const r = await fetch(url);
    if (r.ok) { writeFileSync(file, Buffer.from(await r.arrayBuffer())); return true; }
    if (r.status === 429) { const wait = 20000 * (i + 1); console.log(`  429, warte ${wait / 1000}s`); await new Promise((res) => setTimeout(res, wait)); continue; }
    throw new Error(`${r.status} ${url}`);
  }
  throw new Error(`gab auf: ${url}`);
}

async function textures() {
  for (const [name, id] of Object.entries(TEXTURES)) {
    const info = await (await fetch(`https://api.polyhaven.com/files/${id}`)).json();
    for (const [map, key] of [['diff', 'Diffuse'], ['nor', 'nor_gl'], ['arm', 'arm']]) {
      const url = info[key]?.['1k']?.jpg?.url;
      if (!url) continue;
      const jpg = join(here, '..', '.cache', 'tex', `${name}_${map}.jpg`);
      const webp = join(out, 'tex', `${name}_${map}.webp`);
      if (await fetchTo(url, jpg)) console.log('  ', name, map);
      // als WebP ausliefern (gut ein Viertel der Größe)
      if (!existsSync(webp)) { mkdirSync(dirname(webp), { recursive: true }); execFileSync('convert', [jpg, '-quality', '84', '-define', 'webp:method=6', webp]); }
    }
  }
  credit('Textures', Object.values(TEXTURES).map((id) => `Poly Haven – ${id} (CC0) https://polyhaven.com/a/${id}`));
}

async function people() {
  const base = 'https://huggingface.co/datasets/codepawl/rocketbox-avatars-glb/resolve/main';
  for (const id of [...PEOPLE, ...ANIMALS]) {
    const file = join(here, '..', '.cache', 'people', `${id}.glb`); // Rohdateien; tools/models.mjs verkleinert sie nach assets/dream/people
    try { if (await fetchTo(`${base}/objects/${id}/${id}.glb`, file)) console.log('  ', id); }
    catch (e) { console.log('  FEHLT', id, e.message); }
    await new Promise((r) => setTimeout(r, 1500));
  }
  credit('People and animals', ['Microsoft Rocketbox Avatar Library – Copyright (c) 2020 Microsoft, MIT License. https://github.com/microsoft/Microsoft-Rocketbox',
    'GLB conversion: codepawl/rocketbox-avatars-glb (Hugging Face), MIT.',
    'Gonzalez-Franco et al., The Rocketbox library and the utility of freely available rigged avatars, Frontiers in Virtual Reality 2020, doi:10.3389/frvir.2020.561558']);
}

function credit(section, lines) {
  const f = join(out, 'CREDITS.txt');
  let txt = existsSync(f) ? readFileSync(f, 'utf8') : 'Haven, 2126 – credits for third-party assets\n';
  const block = `\n## ${section}\n${lines.join('\n')}\n`;
  txt = txt.replace(new RegExp(`\\n## ${section}\\n[\\s\\S]*?(?=\\n## |$)`), '') + block;
  writeFileSync(f, txt);
}

const what = process.argv[2];
if (what === 'textures') await textures();
else if (what === 'people') await people();
else console.log('node tools/assets.mjs textures|people');

