// Sprech-, Gedanken- und Stella-Blasen über den Köpfen. Wörter erscheinen einzeln, synchron zur Stimme.
import * as THREE from 'three';

const CSS = `
.d-bub{position:absolute;left:0;top:0;transform-origin:50% 100%;max-width:300px;min-width:60px;padding:11px 15px 12px;border-radius:20px;font-size:15px;line-height:1.38;color:#15151a;background:rgba(255,255,255,.94);box-shadow:0 10px 30px rgba(10,10,30,.18),0 1px 0 rgba(255,255,255,.6) inset;opacity:0;transition:opacity .35s;will-change:transform;font-weight:450;letter-spacing:-.005em}
.d-bub.on{opacity:1}
.d-bub::after{content:"";position:absolute;left:50%;bottom:-8px;margin-left:-8px;border:8px solid transparent;border-top-color:rgba(255,255,255,.94);border-bottom:0}
.d-bub .who{display:block;font-size:11px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:#8b8b98;margin-bottom:3px}
.d-bub .w{opacity:0;transition:opacity .18s}
.d-bub .w.on{opacity:1}
.d-bub.think{background:rgba(250,250,255,.9);border-radius:28px;font-style:italic;color:#3a3a48}
.d-bub.think::after{border:0;width:12px;height:12px;border-radius:50%;background:rgba(250,250,255,.9);bottom:-16px;margin-left:-14px;box-shadow:9px 13px 0 -3px rgba(250,250,255,.9)}
.d-bub.stella{background:linear-gradient(140deg,rgba(28,22,46,.94),rgba(52,32,72,.94));color:#fff;box-shadow:0 12px 40px rgba(120,80,255,.35),0 0 0 1px rgba(255,255,255,.12) inset}
.d-bub.stella::after{border-top-color:rgba(40,28,60,.94)}
.d-bub.stella .who{color:#ffb4d6;display:flex;gap:6px;align-items:center}
.d-bub.stella .who svg{width:12px;height:12px}
.d-bub .card{display:block;margin-top:8px;padding:6px 10px;border-radius:10px;background:rgba(255,255,255,.12);font-size:12px;color:#f3e9ff;opacity:0;transition:opacity .4s}
.d-bub .card.on{opacity:1}
`;

const STAR = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.4 6.9H22l-6 4.6 2.3 7.1L12 16.3 5.7 20.6 8 13.5 2 8.9h7.6z"/></svg>';

export interface WordTime { w: string; s: number; e: number; }

export class Bubble {
  el = document.createElement('div');
  private words: HTMLSpanElement[] = [];
  private times: WordTime[] = [];
  private card: HTMLSpanElement | null = null;
  t0 = 0;
  private clock: () => number = () => performance.now() / 1000;
  done = false;
  constructor(layer: HTMLElement, public anchor: THREE.Object3D, kind: 'say' | 'think' | 'stella', who: string, text: string, times: WordTime[] | null, card?: string) {
    this.el.className = `d-bub ${kind}`;
    const label = kind === 'stella' ? `<span class="who">${STAR}Stella</span>` : kind === 'think' ? '' : `<span class="who">${esc(who)}</span>`;
    const parts = text.split(/\s+/);
    this.times = times && times.length === parts.length ? times : estimate(parts);
    this.el.innerHTML = label + parts.map((w) => `<span class="w">${esc(w)}</span>`).join(' ') + (card ? `<span class="card">${esc(card)}</span>` : '');
    this.words = Array.from(this.el.querySelectorAll('.w'));
    this.card = this.el.querySelector('.card');
    layer.appendChild(this.el);
    requestAnimationFrame(() => this.el.classList.add('on'));
  }
  /** Dauer bis alle Wörter sichtbar sind (s) */
  get duration() { return this.times.length ? this.times[this.times.length - 1]!.e : 0; }
  start(at: number, clock?: () => number) { this.t0 = at; if (clock) this.clock = clock; }
  update(_now: number, cam: THREE.PerspectiveCamera, w: number, h: number) {
    const t = this.clock() - this.t0;
    this.words.forEach((el, i) => { if (t >= this.times[i]!.s - 0.02) el.classList.add('on'); });
    if (this.card && t >= this.duration + 0.15) this.card.classList.add('on');
    const p = this.anchor.getWorldPosition(new THREE.Vector3());
    const dist = p.distanceTo(cam.position);
    const v = p.project(cam);
    const visible = v.z < 1 && Math.abs(v.x) < 1.2 && Math.abs(v.y) < 1.2 && dist < 26;
    this.el.style.visibility = visible ? 'visible' : 'hidden';
    if (!visible) return;
    const s = Math.max(0.55, Math.min(1.05, 5.5 / dist));
    // im Bild halten: oben nicht abschneiden, seitlich Rand lassen
    const bw = this.el.offsetWidth * s, bh = this.el.offsetHeight * s;
    const x = Math.max(bw / 2 + 8, Math.min(w - bw / 2 - 8, (v.x * 0.5 + 0.5) * w)), y = Math.max(bh + 10, (-v.y * 0.5 + 0.5) * h);
    this.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%) scale(${s.toFixed(3)})`;
    this.el.style.zIndex = String(1000 - Math.round(dist * 10));
  }
  close() { this.el.classList.remove('on'); setTimeout(() => this.el.remove(), 400); }
}

function esc(s: string) { return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!)); }

/** ohne Tonspur: Lesetempo schätzen */
export function estimate(parts: string[]): WordTime[] {
  let t = 0.1;
  return parts.map((w) => {
    const d = 0.13 + w.replace(/[^a-z0-9]/gi, '').length * 0.045 + (/[.,!?—…]$/.test(w) ? 0.22 : 0);
    const r = { w, s: t, e: t + d };
    t += d;
    return r;
  });
}

export function installBubbleCss() {
  if (document.getElementById('dream-bub-style')) return;
  const s = document.createElement('style'); s.id = 'dream-bub-style'; s.textContent = CSS; document.head.appendChild(s);
}
