// Baut die Traumwelt: dream/src → site/public/assets/dream/dream-<hash>.js und schreibt manifest.json
// (der Portal-Lader in site-src/stella.js liest den Dateinamen daraus).
import * as esbuild from 'esbuild';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const out = join(root, '..', 'site', 'public', 'assets', 'dream');
mkdirSync(out, { recursive: true });
const watch = process.argv.includes('--watch');

const opts = {
  entryPoints: [join(root, 'src', 'main.ts')],
  bundle: true, format: 'esm', target: 'es2022', minify: !watch && !process.env.DREAM_DEBUG, sourcemap: false,
  write: false, legalComments: 'eof', logLevel: 'info',
  define: { 'process.env.NODE_ENV': '"production"' },
};

async function emit(result) {
  const code = result.outputFiles[0].contents;
  const hash = createHash('sha1').update(code).digest('hex').slice(0, 10);
  const name = `dream-${hash}.js`;
  for (const f of readdirSync(out)) if (/^dream-[0-9a-f]{10}\.js$/.test(f) && f !== name) unlinkSync(join(out, f));
  writeFileSync(join(out, name), code);
  writeFileSync(join(out, 'manifest.json'), JSON.stringify({ js: `/assets/dream/${name}` }) + '\n');
  console.log(`dream: ${name} (${(code.length / 1024).toFixed(0)} KB)`);
}

if (watch) {
  const ctx = await esbuild.context({ ...opts, plugins: [{ name: 'emit', setup(b) { b.onEnd((r) => r.errors.length || emit(r)); } }] });
  await ctx.watch();
} else {
  await emit(await esbuild.build(opts));
}
