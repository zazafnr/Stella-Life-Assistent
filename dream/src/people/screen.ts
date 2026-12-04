// Bildschirm im Handy einer Figur: Stella-App (oder Telegram) als Canvas-Textur. Aus der Nähe lesbar.
import * as THREE from 'three';

type Msg = { from: 'me' | 'stella'; text: string; shown: number; card?: string; cardOn?: boolean; voice?: boolean };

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
  /** Sprachnachricht: nächster gesprochener Satz landet als Sprachnachricht im Chat */
  voiceNext = false;
  recording = false;

  constructor() {
    this.canvas.width = W; this.canvas.height = H;
    this.ctx = this.canvas.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
  }

  reset(mode: PhoneScreen['mode'] = 'stella') { this.msgs = []; this.typing = null; this.banner = null; this.mode = mode; this.voiceNext = false; this.recording = false; this.dirty = true; }
  voice(text: string) { this.msgs.push({ from: 'me', text, shown: 999, voice: true }); this.voiceNext = false; this.recording = false; this.dirty = true; }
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
    // Hintergrund wie in der App: Himmelsverlauf oben (--sky → --tint → --bg), Telegram grünlich
    const bg = c.createLinearGradient(0, 0, 0, H);
    if (tg) { bg.addColorStop(0, '#dfe9d8'); bg.addColorStop(1, '#c9dcc0'); }
    else { bg.addColorStop(0, '#CFE6FF'); bg.addColorStop(0.3, '#E8F0FE'); bg.addColorStop(0.62, '#F3F6FB'); bg.addColorStop(1, '#FFFFFF'); }
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    if (!tg) clouds(c);
    // Statusleiste
    c.fillStyle = tg ? '#fff' : '#0F2A4A'; c.font = '600 20px Geist, system-ui, sans-serif'; c.textBaseline = 'middle';
    if (tg) { c.fillStyle = '#517da2'; c.fillRect(0, 0, W, 112); c.fillStyle = '#fff'; }
    c.fillText('9:41', 26, 28);
    c.textAlign = 'right'; c.fillText('100%', W - 24, 28); c.textAlign = 'left';
    // Kopf: echtes App-Logo + Name
    if (tg) { c.save(); c.translate(34, 74); star(c, 14, '#fff'); c.restore(); }
    else appIcon(c, 22, 54, 42);
    c.font = '700 26px Geist, system-ui, sans-serif'; c.fillStyle = tg ? '#fff' : '#0F2A4A';
    c.fillText(tg ? 'Stella · bot' : 'Stella', tg ? 60 : 76, 75);
    if (!tg) { c.font = '500 15px Geist, system-ui, sans-serif'; c.fillStyle = '#5B7190'; c.fillText('Your assistant', 76, 98); }
    if (this.mode === 'calendar') { this.calendar(c); return this.finish(); }
    const first = (this.owner || '').split(' ')[0] || 'there';
    const ink = tg ? '#111' : '#0F2A4A', muted = tg ? '#6b7a66' : '#5B7190';
    // leerer Chat: Startseite der App (Begrüßung, heute, Wetter) bzw. Begrüßung des Bots – nie ein leerer Bildschirm
    if (!this.msgs.length && !tg) {
      c.fillStyle = muted; c.font = '500 24px Geist, system-ui, sans-serif'; c.fillText('Good morning,', 28, 168);
      c.fillStyle = ink; c.font = '700 40px Geist, system-ui, sans-serif'; c.fillText(ellipsize(c, first, W - 56), 28, 214);
      c.fillStyle = muted; c.font = '500 19px Geist, system-ui, sans-serif'; c.fillText('Thursday, 4 December', 28, 252);
      const card = (y: number, h: number) => { c.save(); c.shadowColor = 'rgba(15,42,74,0.1)'; c.shadowBlur = 18; c.shadowOffsetY = 6; c.fillStyle = '#fff'; roundRect(c, 22, y, W - 44, h, 22); c.fill(); c.restore(); };
      card(284, 196);
      c.fillStyle = muted; c.font = '600 16px Geist, system-ui, sans-serif'; c.fillText('TODAY', 44, 318);
      const rows: [string, string, string][] = [['10:00', 'Team call', '#1F6FEB'], ['13:30', 'Lunch with Sam', '#FF6FA8'], ['18:00', 'Gym', '#22a06b']];
      rows.forEach(([t, what, col], k) => {
        const y = 362 + k * 40;
        c.fillStyle = col; c.beginPath(); c.arc(50, y - 7, 6, 0, Math.PI * 2); c.fill();
        c.fillStyle = muted; c.font = '500 20px Geist, system-ui, sans-serif'; c.fillText(t, 68, y);
        c.fillStyle = ink; c.font = '500 21px Geist, system-ui, sans-serif'; c.fillText(what, 140, y);
      });
      card(498, 92);
      c.font = '600 40px Geist, system-ui, sans-serif'; c.fillStyle = '#f5b301'; c.fillText('☀', 44, 548);
      c.fillStyle = ink; c.font = '700 30px Geist, system-ui, sans-serif'; c.fillText('22°', 98, 548);
      c.fillStyle = muted; c.font = '500 19px Geist, system-ui, sans-serif'; c.fillText('Sunny · no rain today', 162, 546);
    }
    const intro: Msg[] = tg && !this.msgs.length ? [{ from: 'stella', text: `Hi ${first}! I’m Stella. Ask me anything – plans, reminders, lists.`, shown: 999 }] : [];
    // Nachrichten von unten nach oben stapeln
    const items: { h: number; draw: (y: number) => void }[] = [];
    const font = '400 27px Geist, system-ui, sans-serif';
    c.font = font;
    for (const m of [...intro, ...this.msgs]) {
      const words = m.text.split(/\s+/);
      const shownText = m.from === 'stella' ? words.slice(0, m.shown).join(' ') : m.text;
      if (m.from === 'stella' && m.shown === 0) continue;
      c.font = m.voice ? 'italic 400 21px Geist, system-ui, sans-serif' : font;
      const lines = wrap(c, shownText, 270);
      const lh = m.voice ? 28 : 35;
      const top = m.voice ? 64 : 0;
      const bh = top + lines.length * lh + 26 + (m.card && m.cardOn ? 60 : 0);
      items.push({ h: bh + 14, draw: (y) => {
        const me = m.from === 'me';
        c.font = m.voice ? 'italic 400 21px Geist, system-ui, sans-serif' : font;
        const bw = Math.min(318, Math.max(m.voice ? 250 : 0, ...lines.map((l) => c.measureText(l).width)) + 36);
        const x = me ? W - 20 - bw : 20;
        c.save();
        if (!tg) { c.shadowColor = me ? 'rgba(31,111,235,0.25)' : 'rgba(15,42,74,0.08)'; c.shadowBlur = 16; c.shadowOffsetY = 6; }
        c.fillStyle = me ? (tg ? '#effdde' : '#1F6FEB') : '#ffffff';
        c.beginPath(); c.roundRect(x, y, bw, bh, me ? [24, 24, 6, 24] : [24, 24, 24, 6]); c.fill();
        c.restore();
        if (!me && !tg) { c.strokeStyle = 'rgba(15,42,74,0.09)'; c.lineWidth = 1.5; c.beginPath(); c.roundRect(x, y, bw, bh, [24, 24, 24, 6]); c.stroke(); }
        const fg = me ? (tg ? '#1c2a12' : '#ffffff') : ink;
        if (m.voice) {
          // Sprachnachricht: Abspielknopf, Wellenform, Dauer; darunter die Abschrift
          c.fillStyle = me ? 'rgba(255,255,255,0.22)' : '#E8F0FE'; c.beginPath(); c.arc(x + 38, y + 36, 20, 0, Math.PI * 2); c.fill();
          c.fillStyle = fg; c.beginPath(); c.moveTo(x + 32, y + 26); c.lineTo(x + 47, y + 36); c.lineTo(x + 32, y + 46); c.fill();
          for (let k = 0; k < 22; k++) { const hh = 6 + Math.abs(Math.sin(k * 1.7) * 18) * (0.5 + 0.5 * Math.sin(k * 0.6)); c.fillRect(x + 70 + k * 7, y + 36 - hh / 2, 4, hh); }
          c.font = '500 17px Geist, system-ui, sans-serif'; c.fillText('0:04', x + bw - 52, y + 42);
          c.globalAlpha = 0.85;
        }
        c.fillStyle = fg;
        c.font = m.voice ? 'italic 400 21px Geist, system-ui, sans-serif' : font;
        lines.forEach((l, k) => c.fillText(l, x + 18, y + top + 32 + k * lh));
        c.globalAlpha = 1;
        if (m.card && m.cardOn) {
          c.fillStyle = tg ? '#e6f0fa' : '#E8F0FE';
          roundRect(c, x + 12, y + bh - 64, bw - 24, 50, 14); c.fill();
          c.fillStyle = tg ? '#28527a' : '#1F6FEB'; c.font = '600 20px Geist, system-ui, sans-serif';
          c.fillText(ellipsize(c, '✓ ' + m.card, bw - 48), x + 24, y + bh - 38);
        }
      } });
    }
    let y = H - 120;
    // Eingabefeld: weiße Pille mit blauem Senden-Knopf (bei Sprachnachricht: Aufnahme)
    c.save();
    if (!tg) { c.shadowColor = 'rgba(15,42,74,0.1)'; c.shadowBlur = 18; c.shadowOffsetY = 4; }
    c.fillStyle = '#fff';
    roundRect(c, 18, H - 94, W - 36, 62, 31); c.fill();
    c.restore();
    if (!tg) { c.fillStyle = '#1F6FEB'; c.beginPath(); c.arc(W - 50, H - 63, 22, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.moveTo(W - 50, H - 54); c.lineTo(W - 50, H - 72); c.moveTo(W - 58, H - 64); c.lineTo(W - 50, H - 72); c.lineTo(W - 42, H - 64); c.stroke(); }
    c.font = '400 24px Geist, system-ui, sans-serif';
    if (this.recording) {
      const on = Math.floor(performance.now() / 500) % 2;
      c.fillStyle = on ? '#e5484d' : '#f3a1a3'; c.beginPath(); c.arc(46, H - 63, 9, 0, Math.PI * 2); c.fill();
      c.fillStyle = ink; c.fillText('Recording…', 66, H - 62);
      this.dirty = true;
    } else if (this.typing) {
      c.fillStyle = ink;
      const t = this.typing.text.slice(0, this.typing.shown);
      c.fillText(ellipsize(c, t, W - 130, true) + (Math.floor(performance.now() / 400) % 2 ? '|' : ' '), 40, H - 62);
    } else { c.fillStyle = tg ? '#999' : '#8A9BB4'; c.fillText(tg ? 'Message' : 'Ask Stella…', 40, H - 62); }
    for (let k = items.length - 1; k >= 0; k--) { y -= items[k]!.h; if (y < 120) break; items[k]!.draw(y); }
    // Mitteilung oben
    if (this.banner) {
      c.save(); c.shadowColor = 'rgba(15,42,74,0.18)'; c.shadowBlur = 24; c.shadowOffsetY = 8;
      c.fillStyle = 'rgba(255,255,255,0.97)';
      roundRect(c, 14, 14, W - 28, 108, 24); c.fill(); c.restore();
      appIcon(c, 28, 30, 30);
      c.fillStyle = '#5B7190'; c.font = '600 16px Geist, system-ui, sans-serif'; c.fillText('STELLA · now', 68, 46);
      c.fillStyle = '#0F2A4A'; c.font = '400 19px Geist, system-ui, sans-serif';
      wrap(c, this.banner.text, W - 70).slice(0, 2).forEach((l, k) => c.fillText(l, 30, 80 + k * 24));
    }
    this.finish();
  }

  private calendar(c: CanvasRenderingContext2D) {
    c.font = '500 18px Geist, system-ui, sans-serif';
    for (let h = 0; h < 9; h++) {
      const y = 150 + h * 70;
      c.fillStyle = '#5B7190'; c.fillText(`${9 + h}:00`, 20, y);
      c.fillStyle = 'rgba(15,42,74,0.08)'; c.fillRect(90, y, W - 110, 1);
    }
    const p = Math.min(1, (performance.now() % 4000) / 2500);
    c.fillStyle = '#1F6FEB'; roundRect(c, 100, 150 + 70 * (3 + p * 1.5), W - 130, 60, 12); c.fill();
    c.fillStyle = '#ffffff'; c.fillText('Design review', 116, 150 + 70 * (3 + p * 1.5) + 32);
    c.fillStyle = '#FFE8F1'; roundRect(c, 100, 150 + 70 * 7, W - 130, 60, 12); c.fill();
    c.fillStyle = '#c2457a'; c.fillText('Free', 116, 150 + 70 * 7 + 32);
    this.dirty = true;
  }

  private finish() { this.tex.needsUpdate = true; }
}

/** echtes Stella-App-Logo (wie web/public/icon.svg): Himmel, Wolken, rosa Stern mit Schweif */
function appIcon(c: CanvasRenderingContext2D, x: number, y: number, s: number) {
  c.save(); c.translate(x, y); c.scale(s / 512, s / 512);
  const sky = c.createLinearGradient(0, 0, 0, 512); sky.addColorStop(0, '#9CCBFF'); sky.addColorStop(1, '#E9F3FF');
  c.fillStyle = sky; c.beginPath(); c.roundRect(0, 0, 512, 512, 112); c.fill();
  c.fillStyle = '#fff';
  c.beginPath(); c.ellipse(150, 392, 96, 40, 0, 0, Math.PI * 2); c.arc(130, 366, 44, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.arc(186, 356, 56, 0, Math.PI * 2); c.fill();
  c.globalAlpha = 0.8; c.beginPath(); c.ellipse(396, 414, 72, 28, 0, 0, Math.PI * 2); c.arc(406, 392, 36, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
  const tail = c.createLinearGradient(84, 150, 214, 218); tail.addColorStop(0, 'rgba(255,255,255,0)'); tail.addColorStop(1, 'rgba(255,255,255,0.95)');
  c.strokeStyle = tail; c.lineWidth = 12; c.lineCap = 'round'; c.beginPath(); c.moveTo(84, 150); c.lineTo(214, 218); c.stroke();
  const st = c.createLinearGradient(164, 96, 416, 348); st.addColorStop(0, '#FFB3CF'); st.addColorStop(1, '#FF6FA8');
  c.fillStyle = st;
  c.beginPath(); c.moveTo(290, 96); c.bezierCurveTo(299, 172, 340, 213, 416, 222); c.bezierCurveTo(340, 231, 299, 272, 290, 348);
  c.bezierCurveTo(281, 272, 240, 231, 164, 222); c.bezierCurveTo(240, 213, 281, 172, 290, 96); c.fill();
  c.restore();
}

/** weiche Wolken oben im Himmelsverlauf, wie in der App */
function clouds(c: CanvasRenderingContext2D) {
  c.save(); c.fillStyle = 'rgba(255,255,255,0.75)';
  for (const [x, y, r] of [[300, 150, 34], [338, 140, 26], [266, 158, 24], [70, 190, 22], [96, 184, 16]] as const) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); }
  c.restore();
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
