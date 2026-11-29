// Ladebildschirm beim Einschlafen: Nachthimmel im Traum mit ziehenden Wolken, funkelnden Sternen und Sternschnuppen,
// „Starting to sleep“ und „by EVOLSIOR“. Alle Bewegungen laufen als CSS-Transform/Opacity-Animationen, damit sie auch
// flüssig bleiben, während im Hintergrund die Welt lädt und der Hauptthread beschäftigt ist.

const CSS = `
#dream-root .d-sleep{position:absolute;inset:0;overflow:hidden;opacity:0;pointer-events:none;display:none;
  background:radial-gradient(130% 95% at 50% 118%,#ffd1e4 0%,#e3b3f0 16%,#9d8cf2 34%,#4d43a8 56%,#211c58 78%,#0c0a26 100%)}
#dream-root .d-sleep.on{display:block}
#dream-root .d-sleep canvas{position:absolute;pointer-events:none}
#dream-root .d-sleep .stars{inset:0;width:100%;height:100%}
#dream-root .d-sleep .stars.b{animation:d-twinkle 4.6s ease-in-out infinite alternate}
#dream-root .d-sleep .stars.c{animation:d-twinkle 3.1s ease-in-out -1.7s infinite alternate-reverse}
@keyframes d-twinkle{from{opacity:.15}to{opacity:1}}
#dream-root .d-sleep .moon{position:absolute;right:13vw;top:11vh;width:min(9vw,120px);aspect-ratio:1;border-radius:50%;
  background:radial-gradient(circle at 38% 36%,#fffaf2 0%,#fff1e6 45%,#f6d9ea 75%,#e8c4f0 100%);
  box-shadow:0 0 40px 10px rgba(255,236,246,.45),0 0 140px 50px rgba(220,190,255,.28),0 0 320px 120px rgba(170,150,255,.16);
  animation:d-moon 9s ease-in-out infinite alternate}
@keyframes d-moon{to{transform:translateY(-6px) scale(1.015)}}
#dream-root .d-sleep .clouds{position:absolute;left:0;right:0;top:0;height:62vh;
  -webkit-mask:linear-gradient(#000 55%,transparent);mask:linear-gradient(#000 55%,transparent)}
#dream-root .d-sleep .cloud{left:0;will-change:transform;animation:d-drift var(--t) linear var(--dl) infinite}
@keyframes d-drift{from{transform:translateX(-75vw)}to{transform:translateX(115vw)}}
#dream-root .d-sleep .haze{position:absolute;left:-10%;right:-10%;bottom:-8vh;height:44vh;
  background:radial-gradient(60% 70% at 50% 100%,rgba(255,226,240,.55),rgba(255,210,235,0) 70%);animation:d-haze 8s ease-in-out infinite alternate}
@keyframes d-haze{to{opacity:.65;transform:scale(1.04)}}
#dream-root .d-shoot{position:absolute;height:2.5px;width:var(--l);border-radius:2px;transform-origin:100% 50%;opacity:0;
  background:linear-gradient(90deg,rgba(255,255,255,0),rgba(255,226,242,.4) 55%,#fff);
  animation:d-shoot var(--t) cubic-bezier(.3,.55,.45,1) forwards}
#dream-root .d-shoot::after{content:'';position:absolute;right:-3px;top:50%;width:6px;height:6px;margin-top:-3px;border-radius:50%;background:#fff;
  box-shadow:0 0 8px 2px #fff,0 0 22px 7px var(--c)}
@keyframes d-shoot{0%{opacity:0;transform:rotate(var(--a)) translateX(0) scaleX(.25)}12%{opacity:1}72%{opacity:1}
  100%{opacity:0;transform:rotate(var(--a)) translateX(var(--d)) scaleX(1)}}
#dream-root .d-sleep .txt{position:absolute;left:0;right:0;top:50%;transform:translateY(-58%);text-align:center;color:#fff}
#dream-root .d-sleep h2{margin:0;font:300 clamp(36px,5.2vw,72px)/1.1 Geist,ui-sans-serif,system-ui,sans-serif;letter-spacing:.015em;
  text-shadow:0 0 28px rgba(255,205,235,.65),0 0 80px rgba(190,170,255,.5);animation:d-breath 5.5s ease-in-out 2.6s infinite}
#dream-root .d-sleep h2 span{display:inline-block;opacity:0;filter:blur(10px);transform:translateY(10px);
  animation:d-letter 1.4s cubic-bezier(.2,.7,.2,1) forwards;animation-delay:calc(var(--i) * 75ms + .5s);white-space:pre}
@keyframes d-letter{to{opacity:1;filter:blur(0);transform:none}}
@keyframes d-breath{50%{text-shadow:0 0 36px rgba(255,215,240,.85),0 0 110px rgba(200,180,255,.7)}}
#dream-root .d-sleep .d-load{position:relative;margin:30px auto 0;width:min(220px,40vw);height:1px;background:rgba(255,255,255,.18);opacity:0;
  transition:opacity 1.2s;overflow:hidden;border-radius:1px}
#dream-root .d-sleep .d-load i{position:absolute;left:0;top:0;bottom:0;width:var(--p,0%);background:linear-gradient(90deg,rgba(255,255,255,.3),#fff);
  box-shadow:0 0 10px rgba(255,220,240,.9);transition:width .6s ease}
#dream-root .d-sleep .by{position:absolute;left:0;right:0;bottom:6.5vh;text-align:center;color:rgba(255,255,255,.78);
  font:500 12px Geist,ui-sans-serif,system-ui,sans-serif;letter-spacing:.42em;text-indent:.42em;opacity:0;animation:d-by 2.4s ease 2.2s forwards}
#dream-root .d-sleep .by b{font-weight:600;color:#fff}
@keyframes d-by{to{opacity:1}}
`;

/** kleiner, deterministischer Zufall, damit die Wolken jedes Mal gleich schön aussehen */
function rng(seed: number) {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Eine weiche Wolke aus vielen Puffs: unten lila Schatten, Körper hell-lavendel, oben vom Mond angeleuchtet. */
function cloudSprite(w: number, h: number, seed: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  const r = rng(seed);
  const puffs: { x: number; y: number; r: number }[] = [];
  const n = 46 + Math.floor(r() * 22);
  for (let i = 0; i < n; i++) {
    const t = r();
    const bulge = Math.sin(t * Math.PI);
    const pr = h * (0.07 + 0.2 * bulge * (0.45 + r() * 0.55));
    puffs.push({ x: w * (0.1 + 0.8 * t), y: h * 0.66 - bulge * h * 0.24 * r() - pr * 0.15, r: pr });
  }
  const blob = (x: number, y: number, rad: number, col: string, a: number) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, `rgba(${col},${a})`);
    gr.addColorStop(0.55, `rgba(${col},${a * 0.55})`);
    gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr;
    g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
  };
  for (const p of puffs) blob(p.x, p.y + p.r * 0.35, p.r * 1.25, '120,100,205', 0.32);
  for (const p of puffs) blob(p.x, p.y, p.r * 1.05, '226,214,255', 0.42);
  for (const p of puffs) blob(p.x - p.r * 0.18, p.y - p.r * 0.32, p.r * 0.7, '255,240,250', 0.38);
  return c;
}

function starField(canvas: HTMLCanvasElement, seed: number, count: number, maxR: number) {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  const g = canvas.getContext('2d')!;
  const r = rng(seed);
  for (let i = 0; i < count; i++) {
    // oben dichter, unten zum hellen Horizont hin weniger
    const y = Math.pow(r(), 1.6) * canvas.height * 0.9;
    const x = r() * canvas.width;
    const rad = (0.35 + Math.pow(r(), 3) * maxR) * dpr;
    const a = 0.35 + r() * 0.65;
    const tint = r();
    const col = tint < 0.2 ? '255,214,236' : tint < 0.35 ? '210,220,255' : '255,255,255';
    if (rad > 1.4 * dpr) {
      const gr = g.createRadialGradient(x, y, 0, x, y, rad * 4);
      gr.addColorStop(0, `rgba(${col},${a})`);
      gr.addColorStop(0.25, `rgba(${col},${a * 0.35})`);
      gr.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gr;
      g.beginPath(); g.arc(x, y, rad * 4, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = `rgba(${col},${a})`;
    g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
  }
}

export class SleepScene {
  el: HTMLDivElement;
  bar: HTMLDivElement;
  private timer = 0;
  private alive = false;

  constructor(parent: HTMLElement, before: Element | null) {
    if (!document.getElementById('dream-sleep-style')) {
      const s = document.createElement('style'); s.id = 'dream-sleep-style'; s.textContent = CSS; document.head.appendChild(s);
    }
    const title = 'Starting to sleep';
    this.el = document.createElement('div');
    this.el.className = 'd-sleep';
    this.el.setAttribute('aria-live', 'polite');
    this.el.innerHTML = `
      <canvas class="stars a"></canvas><canvas class="stars b"></canvas><canvas class="stars c"></canvas>
      <div class="moon"></div>
      <div class="clouds"></div>
      <div class="haze"></div>
      <div class="shoots"></div>
      <div class="txt"><h2 aria-label="${title}">${[...title].map((ch, i) => `<span style="--i:${i}" aria-hidden="true">${ch}</span>`).join('')}</h2><div class="d-load"><i></i></div></div>
      <div class="by">by <b>EVOLSIOR</b></div>`;
    parent.insertBefore(this.el, before);
    this.bar = this.el.querySelector('.d-load')!;
  }

  /** Szene aufbauen und Animationen starten (erst kurz bevor sie sichtbar wird, damit die Buchstaben dann einblenden). */
  start() {
    if (this.alive) return;
    this.alive = true;
    const q = (s: string) => this.el.querySelector(s) as HTMLElement;
    starField(q('.stars.a') as HTMLCanvasElement, 11, 520, 1.3);
    starField(q('.stars.b') as HTMLCanvasElement, 23, 140, 2.0);
    starField(q('.stars.c') as HTMLCanvasElement, 37, 60, 2.6);
    // Wolken in drei Tiefen: hinten klein/langsam/blass, vorne groß/schneller
    const clouds = q('.clouds');
    const layers = [
      { n: 6, w: 30, top: [4, 24], t: [80, 100], o: 0.5 },
      { n: 4, w: 46, top: [-2, 20], t: [52, 64], o: 0.72 },
      { n: 3, w: 68, top: [-10, 6], t: [32, 40], o: 0.9 },
    ];
    const r = rng(7);
    let seed = 101;
    for (const L of layers) {
      for (let i = 0; i < L.n; i++) {
        const c = cloudSprite(960, 330, seed++);
        c.className = 'cloud';
        const dur = L.t[0] + r() * (L.t[1] - L.t[0]);
        c.style.cssText = `width:${L.w}vw;height:auto;aspect-ratio:960/330;top:${L.top[0] + r() * (L.top[1] - L.top[0])}vh;opacity:${L.o};--t:${dur.toFixed(1)}s;--dl:${(-dur * (i + r() * 0.6) / L.n).toFixed(1)}s`;
        clouds.appendChild(c);
      }
    }
    this.el.classList.add('on');
    const shoot = () => {
      if (!this.alive) return;
      this.shoot();
      this.timer = window.setTimeout(shoot, 600 + Math.random() * 1300);
    };
    this.timer = window.setTimeout(shoot, 900);
    setTimeout(() => { this.bar.style.opacity = '1'; }, 2200);
  }

  /** eine Sternschnuppe: fliegt schräg nach unten, mal von links, mal von rechts */
  private shoot() {
    const box = this.el.querySelector('.shoots')!;
    const s = document.createElement('span');
    s.className = 'd-shoot';
    const fromLeft = Math.random() < 0.5;
    const ang = (fromLeft ? 1 : -1) * (14 + Math.random() * 22) + (fromLeft ? 0 : 180);
    const len = 140 + Math.random() * 220;
    const dist = 380 + Math.random() * 520;
    const t = 1.1 + Math.random() * 1.1;
    const pink = Math.random() < 0.45;
    s.style.cssText = `left:${(fromLeft ? 5 : 35) + Math.random() * 60}vw;top:${3 + Math.random() * 48}vh;--a:${ang.toFixed(1)}deg;--l:${len.toFixed(0)}px;--d:${dist.toFixed(0)}px;--t:${t.toFixed(2)}s;--c:${pink ? 'rgba(255,140,195,.85)' : 'rgba(180,200,255,.8)'}`;
    box.appendChild(s);
    setTimeout(() => s.remove(), t * 1000 + 100);
  }

  setProgress(p: number) { this.bar.style.setProperty('--p', `${Math.round(p * 100)}%`); }

  stop() {
    this.alive = false;
    clearTimeout(this.timer);
    this.el.remove();
  }
}
