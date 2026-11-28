// Vertont alle Zeilen der Szenarien mit OpenAI TTS und holt Wort-Zeitstempel (Transkription mit word timestamps).
//   OPENAI_API_KEY=… NODE_USE_ENV_PROXY=1 node --experimental-strip-types dream/tools/voices.mjs [--only <szenario-id>] [--dry]
//   (NODE_USE_ENV_PROXY nur in Cloud-Sitzungen nötig, damit fetch den Proxy mit dem hinterlegten Schlüssel nimmt)
// Ausgabe: site/public/assets/dream/voices/<key>-<hash>.mp3 + manifest.json { key: { f, w: [[start,end]…], d } }.
// Bereits vertonte Zeilen (gleicher Text, gleiche Stimme) werden übersprungen. Dateinamen tragen einen Hash → neue Fassung = neuer Name.
import { createHash } from 'node:crypto';
import { mkdirSync, existsSync, readFileSync, writeFileSync, readdirSync, unlinkSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { SCENARIOS } from '../scenarios/scenarios.ts';
import { CAST, STELLA_VOICE } from '../scenarios/cast.ts';

const here = dirname(fileURLToPath(import.meta.url));
const OUT = join(here, '..', '..', 'site', 'public', 'assets', 'dream', 'voices');
const TMP = join(here, '..', '.cache', 'voices');
mkdirSync(OUT, { recursive: true }); mkdirSync(TMP, { recursive: true });
const KEY = process.env.OPENAI_API_KEY || 'sk-proxy-injects-the-real-key';
const BASE = process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1';
const MODEL = process.env.TTS_MODEL || 'gpt-4o-mini-tts';
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;
const dry = process.argv.includes('--dry');
const cast = new Map(CAST.map((c) => [c.id, c]));

const THINK = ' This is an inner thought: speak quietly and close, almost under the breath, relaxed and natural.';

function jobs() {
  const out = [];
  for (const s of SCENARIOS) {
    if (only && s.id !== only) continue;
    s.lines.forEach((l, i) => {
      let text, voice, style, pitch = 0;
      if ('stella' in l) { text = l.stella; voice = STELLA_VOICE.voice; style = STELLA_VOICE.style; }
      else if ('say' in l || 'think' in l) {
        const p = cast.get(l.who);
        if (!p) throw new Error(`Besetzung fehlt: ${l.who}`);
        text = 'say' in l ? l.say : l.think; voice = p.voice; style = p.style + ('think' in l ? THINK : ' Speak naturally, like in a real conversation outdoors.'); pitch = p.pitch ?? 0;
      } else return;
      const key = `${s.id}.${i}`;
      const hash = createHash('sha1').update(JSON.stringify([MODEL, text, voice, style, pitch])).digest('hex').slice(0, 8);
      out.push({ key, text, voice, style, pitch, file: `${key}-${hash}.mp3` });
    });
  }
  return out;
}

async function api(path, init, tries = 5) {
  for (let i = 0; i < tries; i++) {
    const r = await fetch(`${BASE}${path}`, { ...init, headers: { Authorization: `Bearer ${KEY}`, ...(init.headers || {}) } });
    if (r.ok) return r;
    const body = await r.text();
    if (/insufficient_quota|credit_balance_exhausted/.test(body)) throw new Error('OpenAI: kein Guthaben (Billing aufladen)');
    if (r.status === 429 || r.status >= 500) { await new Promise((res) => setTimeout(res, 3000 * (i + 1))); continue; }
    throw new Error(`${r.status} ${body.slice(0, 300)}`);
  }
  throw new Error('zu viele Versuche');
}

async function tts(j) {
  const r = await api('/audio/speech', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: MODEL, voice: j.voice, input: j.text, instructions: j.style, response_format: 'wav' }) });
  const raw = join(TMP, j.file.replace('.mp3', '.wav'));
  writeFileSync(raw, Buffer.from(await r.arrayBuffer()));
  // Stille am Rand kürzen, Kinder etwas höher, Lautheit angleichen, mono 48 kbit/s
  const filters = ['silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05', 'areverse', 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.12', 'areverse'];
  if (j.pitch) { const k = Math.pow(2, j.pitch / 12); filters.push(`asetrate=24000*${k.toFixed(4)}`, 'aresample=24000', `atempo=${(1 / k).toFixed(4)}`); }
  filters.push('loudnorm=I=-18:TP=-2:LRA=9');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', raw, '-af', filters.join(','), '-ac', '1', '-ar', '24000', '-b:a', '48k', join(OUT, j.file)]);
  return raw;
}

async function words(j) {
  const fd = new FormData();
  fd.append('file', new Blob([readFileSync(join(OUT, j.file))], { type: 'audio/mpeg' }), j.file);
  fd.append('model', 'whisper-1');
  fd.append('response_format', 'verbose_json');
  fd.append('timestamp_granularities[]', 'word');
  fd.append('language', 'en');
  fd.append('prompt', j.text);
  const r = await api('/audio/transcriptions', { method: 'POST', body: fd });
  const data = await r.json();
  return { heard: data.words ?? [], dur: data.duration ?? 0 };
}

const norm = (w) => w.toLowerCase().replace(/[^a-z0-9]/g, '');
const numWords = { 1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five' };

/** unsere Wörter (nach Leerzeichen getrennt) den gehörten Wörtern zuordnen; Lücken interpolieren */
function align(text, heard, dur) {
  const ours = text.split(/\s+/);
  const out = new Array(ours.length).fill(null);
  let h = 0;
  for (let i = 0; i < ours.length; i++) {
    const n = norm(ours[i]);
    if (!n) continue;
    for (let k = h; k < Math.min(heard.length, h + 4); k++) {
      const hn = norm(heard[k].word);
      if (hn === n || (hn && n.startsWith(hn)) || (n && hn.startsWith(n)) || numWords[hn] === n) { out[i] = [heard[k].start, heard[k].end]; h = k + 1; break; }
    }
  }
  // Lücken füllen
  let last = 0;
  for (let i = 0; i < out.length; i++) {
    if (out[i]) { last = out[i][1]; continue; }
    let j = i; while (j < out.length && !out[j]) j++;
    const end = j < out.length ? out[j][0] : dur || last + 0.4 * (j - i);
    const step = (end - last) / (j - i + 1);
    for (let k = i; k < j; k++) out[k] = [last + step * (k - i + 1) - step * 0.8, last + step * (k - i + 1)];
    i = j - 1;
  }
  return out.map(([a, b]) => [Math.max(0, +a.toFixed(3)), +b.toFixed(3)]);
}

async function main() {
  const list = jobs();
  const manPath = join(OUT, 'manifest.json');
  const man = existsSync(manPath) ? JSON.parse(readFileSync(manPath, 'utf8')) : {};
  const todo = list.filter((j) => !(man[j.key]?.f === j.file && existsSync(join(OUT, j.file))));
  const chars = todo.reduce((n, j) => n + j.text.length, 0);
  console.log(`${list.length} Zeilen, ${todo.length} neu (${chars} Zeichen)`);
  if (dry) return;
  let done = 0;
  const worker = async () => {
    for (;;) {
      const j = todo.shift();
      if (!j) return;
      await tts(j);
      const { heard, dur } = await words(j);
      man[j.key] = { f: j.file, w: align(j.text, heard, dur), d: +dur.toFixed(3) };
      writeFileSync(manPath, JSON.stringify(man));
      console.log(`  ${++done}  ${j.key}  (${j.voice})`);
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  // verwaiste Dateien entfernen (nur bei vollem Lauf)
  if (!only) {
    const keep = new Set(list.map((j) => j.file));
    for (const k of Object.keys(man)) if (!list.some((j) => j.key === k)) delete man[k];
    for (const f of readdirSync(OUT)) if (f.endsWith('.mp3') && !keep.has(f)) unlinkSync(join(OUT, f));
    writeFileSync(manPath, JSON.stringify(man));
  }
  console.log('fertig');
}

main().catch((e) => { console.error(e); process.exit(1); });
