// Schriftzüge beim Aufwachen: Buchstabe für Buchstabe aus der Unschärfe, dann sanft auflösen.

const CSS = `
#dream-root .d-titles{position:absolute;inset:0;display:grid;place-items:center;pointer-events:none;z-index:4}
#dream-root .d-title{position:absolute;text-align:center;color:#fff;text-shadow:0 0 28px rgba(255,220,245,.55),0 2px 18px rgba(30,20,60,.35);transition:opacity 1.1s ease,filter 1.1s ease,transform 1.1s ease}
#dream-root .d-title.big{font:600 clamp(40px,6.4vw,92px)/1.02 Geist,ui-sans-serif,system-ui,sans-serif;letter-spacing:-.035em}
#dream-root .d-title.mid{font:500 clamp(22px,2.6vw,36px)/1.25 Geist,ui-sans-serif,system-ui,sans-serif;letter-spacing:-.015em;max-width:min(860px,86vw)}
#dream-root .d-title .by{display:block;margin-top:18px;font:500 clamp(11px,1vw,13px)/1 "Geist Mono",ui-monospace,monospace;letter-spacing:.42em;text-transform:uppercase;opacity:0;transition:opacity 1.4s ease .9s}
#dream-root .d-title.on .by{opacity:.8}
#dream-root .d-title .c{display:inline-block;opacity:0;filter:blur(14px);transform:translateY(.32em) scale(.94);transition:opacity .9s cubic-bezier(.2,.7,.2,1),filter .9s cubic-bezier(.2,.7,.2,1),transform .9s cubic-bezier(.2,.7,.2,1);white-space:pre}
#dream-root .d-title.on .c{opacity:1;filter:blur(0);transform:none}
#dream-root .d-title.out{opacity:0;filter:blur(16px);transform:translateY(-.2em) scale(1.03)}
#dream-root .d-skip{position:absolute;right:20px;bottom:18px;font:500 12px Geist,system-ui,sans-serif;color:rgba(255,255,255,.7);letter-spacing:.04em;opacity:0;transition:opacity 1s;pointer-events:none;z-index:4}
@media (prefers-reduced-motion: reduce){#dream-root .d-title .c{transition-duration:.01s}}
`;

export function installTitleCss() {
  if (document.getElementById('dream-title-style')) return;
  const s = document.createElement('style'); s.id = 'dream-title-style'; s.textContent = CSS; document.head.appendChild(s);
}

/** Zeile anzeigen: Buchstaben mit Versatz einblenden; resolve, wenn alle sichtbar sind */
export function showTitle(layer: HTMLElement, text: string, size: 'big' | 'mid', by?: string): { el: HTMLDivElement; done: Promise<void> } {
  const el = document.createElement('div');
  el.className = `d-title ${size}`;
  const step = size === 'big' ? 55 : 22;
  const chars = Array.from(text);
  el.innerHTML = chars.map((c, i) => `<span class="c" style="transition-delay:${i * step}ms">${c === ' ' ? ' ' : c.replace(/[&<>]/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[x]!))}</span>`).join('') + (by ? `<span class="by">${by}</span>` : '');
  el.setAttribute('aria-label', text + (by ? ` ${by}` : ''));
  layer.appendChild(el);
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
  return { el, done: new Promise((r) => setTimeout(r, chars.length * step + 900)) };
}

export function hideTitle(el: HTMLElement) {
  el.classList.add('out');
  setTimeout(() => el.remove(), 1200);
}
