// Bildschirm im Handy einer Figur: Stella-App (oder Telegram) als Canvas-Textur. Aus der Nähe lesbar.
import * as THREE from 'three';

type Msg = { from: 'me' | 'stella'; text: string; shown: number; card?: string; cardOn?: boolean };

const W = 384, H = 816;

export class PhoneScreen {
  canvas = document.createElement('canvas');
  ctx: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
  msgs: Msg[] = [];
  typing: { text: string; shown: number } | null = null;
  banner: { text: string; t: number } | null = null;
  mode: 'stella' | 'telegram' | 'calendar' | 'camera' | 'voice' = 'stella';
  dirty = true;
  owner = '';

  constructor() {
    this.canvas.width = W; this.canvas.height = H;
    this.ctx = this.canvas.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
  }

  reset(mode: PhoneScreen['mode'] = 'stella') { this.msgs = []; this.typing = null; this.banner = null; this.mode = mode; this.dirty = true; }
  startTyping(text: string) { this.typing = { text, shown: 0 }; this.dirty = true; }
  /** gibt true zurück, wenn ein Zeichen dazukam (für Tippgeräusch) */
  typeStep(): boolean {
    if (!this.typing) return false;
    this.typing.shown++;
    this.dirty = true;
    if (this.typing.shown >= this.typing.text.length) { this.msgs.push({ from: 'me', text: this.typing.text, shown: 999 }); this.typing = null; }
    return true;
  }
  stella(text: string, card?: string): Msg { const m: Msg = { from: 'stella', text, shown: 0, card }; this.msgs.push(m); this.dirty = true; return m; }
  push(text: string) { this.banner = { text, t: 0 }; this.dirty = true; }

  draw() {
    if (!this.dirty) return;
    this.dirty = false;
    const c = this.ctx;
    const tg = this.mode === 'telegram';
    // Hintergrund
    const bg = c.createLinearGradient(0, 0, 0, H);
    if (tg) { bg.addColorStop(0, '#dfe9d8'); bg.addColorStop(1, '#c9dcc0'); } else { bg.addColorStop(0, '#120f1c'); bg.addColorStop(1, '#22172e'); }
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    // Statusleiste + Kopf
    c.fillStyle = tg ? '#517da2' : 'rgba(255,255,255,0.04)';
    c.fillRect(0, 0, W, 112);
    c.fillStyle = '#fff'; c.font = '600 20px Geist, system-ui, sans-serif'; c.textBaseline = 'middle';
    c.fillText('9:41', 26, 28);
    c.textAlign = 'right'; c.fillText('100%', W - 24, 28); c.textAlign = 'left';
    // Logo
    c.save(); c.translate(34, 74); star(c, 14, tg ? '#fff' : '#ff9ccb'); c.restore();
    c.font = '600 26px Geist, system-ui, sans-serif'; c.fillStyle = '#fff';
    c.fillText(tg ? 'Stella · bot' : 'Stella', 60, 75);
    if (this.mode === 'calendar') { this.calendar(c); return this.finish(); }
    // Nachrichten von unten nach oben stapeln
    const items: { h: number; draw: (y: number) => void }[] = [];
    const font = '400 22px Geist, system-ui, sans-serif';
    c.font = font;
    for (const m of this.msgs) {
      const words = m.text.split(/\s+/);
      const shownText = m.from === 'stella' ? words.slice(0, m.shown).join(' ') : m.text;
      if (m.from === 'stella' && m.shown === 0) continue;
      const lines = wrap(c, shownText, 250);
      const bh = lines.length * 30 + 28 + (m.card && m.cardOn ? 54 : 0);
      items.push({ h: bh + 14, draw: (y) => {
        const me = m.from === 'me';
        const bw = Math.min(290, Math.max(...lines.map((l) => c.measureText(l).width)) + 34);
        const x = me ? W - 22 - bw : 22;
        c.fillStyle = me ? (tg ? '#effdde' : '#ff7eb3') : tg ? '#ffffff' : 'rgba(255,255,255,0.1)';
        roundRect(c, x, y, bw, bh, 22); c.fill();
        c.fillStyle = me ? (tg ? '#1c2a12' : '#1a0d14') : tg ? '#111' : '#f4f1fa';
        c.font = font;
        lines.forEach((l, i) => c.fillText(l, x + 17, y + 28 + i * 30));
        if (m.card && m.cardOn) {
          c.fillStyle = tg ? '#e6f0fa' : 'rgba(255,255,255,0.12)';
          roundRect(c, x + 12, y + bh - 58, bw - 24, 44, 12); c.fill();
          c.fillStyle = tg ? '#28527a' : '#ffd1e6'; c.font = '500 17px Geist, system-ui, sans-serif';
          c.fillText(ellipsize(c, m.card, bw - 48), x + 24, y + bh - 36);
        }
      } });
    }
    let y = H - 120;
    // Eingabefeld
    c.fillStyle = tg ? '#fff' : 'rgba(255,255,255,0.08)';
    roundRect(c, 18, H - 92, W - 36, 58, 29); c.fill();
    c.font = '400 21px Geist, system-ui, sans-serif';
    if (this.typing) {
      c.fillStyle = tg ? '#111' : '#fff';
      const t = this.typing.text.slice(0, this.typing.shown);
      c.fillText(ellipsize(c, t, W - 110, true) + (Math.floor(performance.now() / 400) % 2 ? '|' : ' '), 40, H - 62);
    } else { c.fillStyle = tg ? '#999' : 'rgba(255,255,255,0.35)'; c.fillText(tg ? 'Message' : 'Ask Stella…', 40, H - 62); }
    for (let i = items.length - 1; i >= 0; i--) { y -= items[i]!.h; if (y < 120) break; items[i]!.draw(y); }
    // Mitteilung oben
    if (this.banner) {
      c.fillStyle = 'rgba(245,243,250,0.96)';
      roundRect(c, 14, 14, W - 28, 108, 24); c.fill();
      c.save(); c.translate(40, 46); star(c, 12, '#e05a9a'); c.restore();
      c.fillStyle = '#555'; c.font = '600 17px Geist, system-ui, sans-serif'; c.fillText('STELLA · now', 60, 47);
      c.fillStyle = '#111'; c.font = '400 19px Geist, system-ui, sans-serif';
      wrap(c, this.banner.text, W - 70).slice(0, 2).forEach((l, i) => c.fillText(l, 30, 78 + i * 24));
    }
    this.finish();
  }

  private calendar(c: CanvasRenderingContext2D) {
    c.font = '500 18px Geist, system-ui, sans-serif';
    for (let h = 0; h < 9; h++) {
      const y = 150 + h * 70;
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillText(`${9 + h}:00`, 20, y);
      c.fillStyle = 'rgba(255,255,255,0.06)'; c.fillRect(90, y, W - 110, 1);
    }
    const p = Math.min(1, (performance.now() % 4000) / 2500);
    c.fillStyle = '#ff7eb3'; roundRect(c, 100, 150 + 70 * (3 + p * 1.5), W - 130, 60, 12); c.fill();
    c.fillStyle = '#1a0d14'; c.fillText('Design review', 116, 150 + 70 * (3 + p * 1.5) + 32);
    c.fillStyle = 'rgba(120,200,160,0.8)'; roundRect(c, 100, 150 + 70 * 7, W - 130, 60, 12); c.fill();
    c.fillStyle = '#0c2018'; c.fillText('Free', 116, 150 + 70 * 7 + 32);
    this.dirty = true;
  }

  private finish() { this.tex.needsUpdate = true; }
}

function star(c: CanvasRenderingContext2D, r: number, color: string) {
  c.fillStyle = color; c.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  c.closePath(); c.fill();
}
function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) { c.beginPath(); c.roundRect(x, y, w, h, r); }
function wrap(c: CanvasRenderingContext2D, text: string, max: number): string[] {
  const out: string[] = []; let line = '';
  for (const w of text.split(/\s+/)) { const t = line ? line + ' ' + w : w; if (c.measureText(t).width > max && line) { out.push(line); line = w; } else line = t; }
  if (line) out.push(line);
  return out.length ? out : [''];
}
function ellipsize(c: CanvasRenderingContext2D, t: string, max: number, fromStart = false) {
  if (c.measureText(t).width <= max) return t;
  while (t.length > 1 && c.measureText('…' + t).width > max) t = fromStart ? t.slice(1) : t.slice(0, -1);
  return fromStart ? '…' + t : t + '…';
}
