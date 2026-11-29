// Alles, was über der 3D-Szene liegt: weiße Blende, Augenlider, Einschlaf-Ladebildschirm, Hinweis, Ebene für Blasen und das Handy.
import { SleepScene } from './sleep';

const CSS = `
#dream-root{position:fixed;inset:0;z-index:2147483000;overflow:hidden;font-family:Geist,ui-sans-serif,system-ui,-apple-system,sans-serif;color:#111;cursor:default;user-select:none;-webkit-user-select:none}
#dream-root{--ft:max(54px,9vh);--fx:max(14px,2.4vw)}
#dream-root.framed{background:#09090B}
#dream-root .d-stage{position:absolute;left:var(--fx);right:var(--fx);top:var(--ft);bottom:var(--ft);border-radius:18px;overflow:hidden;background:#09090B;box-shadow:0 0 0 1px rgba(255,255,255,.07)}
#dream-root .d-bar{position:absolute;left:var(--fx);right:var(--fx);height:var(--ft);display:flex;align-items:center;justify-content:space-between;gap:16px;color:#F4F4F5;opacity:0;transition:opacity 1.2s;pointer-events:none}
#dream-root.framed .d-bar{opacity:1;pointer-events:auto}
#dream-root .d-top{top:0}
#dream-root .d-bottom{bottom:0}
#dream-root .d-brand{display:inline-flex;align-items:center;gap:12px;font:600 14px/1 Geist,system-ui,sans-serif;letter-spacing:.22em}
#dream-root .d-brand svg{width:22px;height:22px}
#dream-root .d-brand .sub{color:#9B9BA5;letter-spacing:.02em;font-weight:400;font-size:13px}
#dream-root .d-brand .sub::before{content:"/";margin-right:10px;color:#5E5E68}
#dream-root .d-tag{font:500 11px/1 "Geist Mono",ui-monospace,monospace;letter-spacing:.14em;text-transform:uppercase;color:#9B9BA5;white-space:nowrap}
#dream-root .d-tag i{display:inline-block;width:6px;height:6px;border-radius:50%;background:#ff8cc0;margin-right:9px;vertical-align:1px;box-shadow:0 0 10px #ff8cc0;animation:d-pulse 2.4s ease-in-out infinite}
@keyframes d-pulse{50%{opacity:.35}}
#dream-root canvas.d-gl{position:absolute;inset:0;width:100%;height:100%;display:block;transition:filter .1s linear}
#dream-root .d-white{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 45%,#fff 0%,#fff 55%,#f6f3ff 100%);opacity:0;pointer-events:none}
#dream-root .d-lids{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
#dream-root .d-bubbles{position:absolute;inset:0;pointer-events:none}
#dream-root .d-hud{display:flex;gap:8px;align-items:center;flex-wrap:nowrap;overflow:hidden;font-size:12px;color:#C9C9D1;opacity:0;transition:opacity 1.5s;pointer-events:auto}
#dream-root .d-hud span{border:1px solid rgba(255,255,255,.1);border-radius:999px;padding:6px 12px;white-space:nowrap;background:rgba(255,255,255,.03)}
#dream-root .d-hud b{font-family:"Geist Mono",ui-monospace,monospace;font-weight:500;color:#F4F4F5;background:rgba(255,255,255,.1);border-radius:5px;padding:1px 6px;margin-right:6px}
#dream-root .d-hud button{all:unset;cursor:pointer}
#dream-root .d-hud .wake{background:#F4F4F5;color:#09090B;border-color:transparent}
#dream-root .d-cross{position:absolute;left:50%;top:50%;width:5px;height:5px;margin:-2.5px 0 0 -2.5px;border-radius:50%;background:rgba(255,255,255,.75);box-shadow:0 0 0 1px rgba(0,0,0,.15);opacity:0;transition:opacity .6s,transform .25s}
#dream-root .d-cross.on{transform:scale(1.8)}
#dream-root .d-note{position:absolute;left:50%;bottom:84px;transform:translate(-50%,8px);font:500 16px Geist,system-ui,sans-serif;color:#fff;background:rgba(12,12,22,.42);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border:1px solid rgba(255,255,255,.18);border-radius:999px;padding:11px 20px;opacity:0;transition:opacity .6s ease,transform .6s ease;pointer-events:none;white-space:nowrap}
#dream-root .d-note.on{opacity:1;transform:translate(-50%,0)}
#dream-root .d-click{position:absolute;left:50%;top:58%;transform:translateX(-50%);font-size:14px;color:#fff;background:rgba(12,12,18,.42);backdrop-filter:blur(10px);border-radius:999px;padding:10px 18px;opacity:0;transition:opacity .6s;pointer-events:none}
`;

export interface Overlay {
  root: HTMLDivElement;
  /** Bühne mit der 3D-Welt (ca. 80 % der Höhe, darüber/darunter die EVOLSIOR-Leisten) */
  stage: HTMLDivElement;
  /** Rahmen ein/aus (schwarzer Hintergrund + Leisten) */
  framed(on: boolean): void;
  canvas: HTMLCanvasElement;
  white: HTMLDivElement;
  lids: HTMLCanvasElement;
  load: HTMLDivElement;
  sleep: SleepScene;
  bubbles: HTMLDivElement;
  titles: HTMLDivElement;
  skip: HTMLDivElement;
  hud: HTMLDivElement;
  cross: HTMLDivElement;
  click: HTMLDivElement;
  note: HTMLDivElement;
  setProgress(p: number): void;
  destroy(): void;
}

export function createOverlay(onWake: () => void, onPhone: () => void): Overlay {
  const style = document.createElement('style');
  style.id = 'dream-style';
  style.textContent = CSS;
  document.head.appendChild(style);

  const root = document.createElement('div');
  root.id = 'dream-root';
  root.setAttribute('role', 'application');
  root.setAttribute('aria-label', 'Haven, 2126 – a walkable dream');
  root.innerHTML = `
    <div class="d-bar d-top">
      <span class="d-brand"><svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><rect x="10" y="5" width="18" height="5" rx="2.5"/><rect x="4" y="13.5" width="18" height="5" rx="2.5"/><rect x="10" y="22" width="18" height="5" rx="2.5"/></svg>EVOLSIOR<span class="sub">Haven, 2126</span></span>
      <span class="d-tag"><i></i>Dreaming</span>
    </div>
    <div class="d-stage">
      <canvas class="d-gl" aria-hidden="true"></canvas>
      <div class="d-bubbles"></div>
      <div class="d-titles" aria-live="polite"></div>
      <div class="d-skip">Click to skip</div>
      <div class="d-cross"></div>
      <div class="d-click">Click to look around</div>
      <div class="d-note" role="status"></div>
    </div>
    <div class="d-bar d-bottom">
      <div class="d-hud">
        <span><b>W A S D</b>walk · <b>Shift</b>run · <b>Space</b>jump</span>
        <button class="phone"><span><b>P</b>your phone</span></button>
        <button class="wake"><span class="wake">Open <em>Get Stella</em> on your phone to wake up</span></button>
        <span><b>Esc</b>release mouse</span>
      </div>
      <span class="d-tag">by EVOLSIOR</span>
    </div>
    <canvas class="d-lids" aria-hidden="true"></canvas>
    <div class="d-white"></div>`;
  document.body.appendChild(root);
  const q = <T extends Element>(s: string) => root.querySelector(s) as T;
  q<HTMLButtonElement>('.d-hud .wake').addEventListener('click', onWake);
  q<HTMLButtonElement>('.d-hud .phone').addEventListener('click', onPhone);
  const sleep = new SleepScene(root, q('.d-white'));
  const load = sleep.bar;
  return {
    root, load, sleep, stage: q('.d-stage'),
    framed(on) { root.classList.toggle('framed', on); },
    canvas: q('canvas.d-gl'), white: q('.d-white'), lids: q('canvas.d-lids'),
    bubbles: q('.d-bubbles'), titles: q('.d-titles'), skip: q('.d-skip'), hud: q('.d-hud'), cross: q('.d-cross'), click: q('.d-click'), note: q('.d-note'),
    setProgress(p) { sleep.setProgress(p); },
    destroy() { sleep.stop(); root.remove(); style.remove(); },
  };
}
