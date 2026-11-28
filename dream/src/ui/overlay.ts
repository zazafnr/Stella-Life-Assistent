// Alles, was über der 3D-Szene liegt: weiße Blende, Augenlider, Hinweis, Ladeanzeige, Ebene für Blasen und das Handy.

const CSS = `
#dream-root{position:fixed;inset:0;z-index:2147483000;overflow:hidden;font-family:Geist,ui-sans-serif,system-ui,-apple-system,sans-serif;color:#111;cursor:default;user-select:none;-webkit-user-select:none}
#dream-root canvas.d-gl{position:absolute;inset:0;width:100%;height:100%;display:block;transition:filter .1s linear}
#dream-root .d-white{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 45%,#fff 0%,#fff 55%,#f6f3ff 100%);opacity:0;pointer-events:none}
#dream-root .d-lids{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
#dream-root .d-load{position:absolute;left:50%;bottom:14vh;transform:translateX(-50%);font-size:13px;letter-spacing:.32em;text-transform:lowercase;color:#8d8aa0;opacity:0;transition:opacity 1.2s}
#dream-root .d-load i{display:block;margin:14px auto 0;height:1px;width:160px;background:linear-gradient(90deg,#b9b4d8 var(--p,0%),#e9e6f5 var(--p,0%))}
#dream-root .d-bubbles{position:absolute;inset:0;pointer-events:none}
#dream-root .d-hud{position:absolute;left:18px;bottom:16px;display:flex;gap:10px;align-items:center;flex-wrap:wrap;font-size:12px;color:#fff;opacity:0;transition:opacity 1.5s;pointer-events:auto}
#dream-root .d-hud span{background:rgba(12,12,18,.38);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.16);border-radius:999px;padding:7px 12px;white-space:nowrap}
#dream-root .d-hud b{font-family:"Geist Mono",ui-monospace,monospace;font-weight:500;background:rgba(255,255,255,.16);border-radius:5px;padding:1px 6px;margin-right:6px}
#dream-root .d-hud button{all:unset;cursor:pointer}
#dream-root .d-hud .wake{background:rgba(255,255,255,.88);color:#111}
#dream-root .d-cross{position:absolute;left:50%;top:50%;width:5px;height:5px;margin:-2.5px 0 0 -2.5px;border-radius:50%;background:rgba(255,255,255,.75);box-shadow:0 0 0 1px rgba(0,0,0,.15);opacity:0;transition:opacity .6s,transform .25s}
#dream-root .d-cross.on{transform:scale(1.8)}
#dream-root .d-note{position:absolute;left:50%;bottom:84px;transform:translate(-50%,8px);font:500 16px Geist,system-ui,sans-serif;color:#fff;background:rgba(12,12,22,.42);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border:1px solid rgba(255,255,255,.18);border-radius:999px;padding:11px 20px;opacity:0;transition:opacity .6s ease,transform .6s ease;pointer-events:none;white-space:nowrap}
#dream-root .d-note.on{opacity:1;transform:translate(-50%,0)}
#dream-root .d-click{position:absolute;left:50%;top:58%;transform:translateX(-50%);font-size:14px;color:#fff;background:rgba(12,12,18,.42);backdrop-filter:blur(10px);border-radius:999px;padding:10px 18px;opacity:0;transition:opacity .6s;pointer-events:none}
`;

export interface Overlay {
  root: HTMLDivElement;
  canvas: HTMLCanvasElement;
  white: HTMLDivElement;
  lids: HTMLCanvasElement;
  load: HTMLDivElement;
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
    <canvas class="d-gl" aria-hidden="true"></canvas>
    <div class="d-bubbles"></div>
    <div class="d-titles" aria-live="polite"></div>
    <div class="d-skip">Click to skip</div>
    <div class="d-cross"></div>
    <div class="d-click">Click to look around</div>
    <div class="d-note" role="status"></div>
    <div class="d-hud">
      <span><b>W A S D</b>walk · <b>Shift</b>run</span>
      <button class="phone"><span><b>P</b>your phone</span></button>
      <button class="wake"><span class="wake">Open <em>Get Stella</em> on your phone to wake up</span></button>
      <span><b>Esc</b>release mouse</span>
    </div>
    <canvas class="d-lids" aria-hidden="true"></canvas>
    <div class="d-white"></div>
    <div class="d-load">drifting off<i></i></div>`;
  document.body.appendChild(root);
  const q = <T extends Element>(s: string) => root.querySelector(s) as T;
  q<HTMLButtonElement>('.d-hud .wake').addEventListener('click', onWake);
  q<HTMLButtonElement>('.d-hud .phone').addEventListener('click', onPhone);
  const load = q<HTMLDivElement>('.d-load');
  return {
    root, load,
    canvas: q('canvas.d-gl'), white: q('.d-white'), lids: q('canvas.d-lids'),
    bubbles: q('.d-bubbles'), titles: q('.d-titles'), skip: q('.d-skip'), hud: q('.d-hud'), cross: q('.d-cross'), click: q('.d-click'), note: q('.d-note'),
    setProgress(p) { load.style.setProperty('--p', `${Math.round(p * 100)}%`); },
    destroy() { root.remove(); style.remove(); },
  };
}
