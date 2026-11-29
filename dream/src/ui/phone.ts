// Das eigene Handy: Startbildschirm mit Apps. Stella und Stella for Students laufen echt (Gast-Modus der Web-App im iframe),
// „Get Stella“ weckt einen auf und führt zurück zur Website.

const CSS = `
.d-phone-wrap{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(8,8,14,.28);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);opacity:0;pointer-events:none;transition:opacity .35s}
.d-phone-wrap.on{opacity:1;pointer-events:auto}
.d-phone{position:relative;width:390px;height:844px;border-radius:58px;background:#0b0b0f;padding:12px;box-shadow:0 40px 120px rgba(0,0,0,.55),0 0 0 2px #2a2a31 inset,0 0 0 1px #000;transform:translateY(40px) scale(var(--ps,1));transform-origin:50% 50%;transition:transform .45s cubic-bezier(.2,.8,.2,1)}
.d-phone-wrap.on .d-phone{transform:translateY(0) scale(var(--ps,1))}
.d-scr{position:relative;width:100%;height:100%;border-radius:46px;overflow:hidden;background:radial-gradient(120% 80% at 20% 10%,#ffd3e6 0%,#c6b7ff 38%,#7f9cf5 70%,#3c4a8f 100%)}
.d-scr .bar{position:absolute;top:0;left:0;right:0;height:50px;display:flex;justify-content:space-between;align-items:center;padding:6px 30px 0;font:600 15px Geist,system-ui,sans-serif;color:#111;z-index:3}
.d-scr .island{position:absolute;top:11px;left:50%;width:120px;height:34px;margin-left:-60px;border-radius:20px;background:#000;z-index:4}
.d-grid{position:absolute;top:84px;left:22px;right:22px;display:grid;grid-template-columns:repeat(4,1fr);gap:26px 14px}
.d-app{all:unset;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:7px;font:500 11.5px Geist,system-ui,sans-serif;color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.35)}
.d-app i{display:grid;place-items:center;width:62px;height:62px;border-radius:16px;box-shadow:0 4px 12px rgba(0,0,0,.18);font-style:normal}
.d-app i svg{width:32px;height:32px}
.d-app i.logo{background:none;overflow:hidden}
.d-app i.logo img{width:100%;height:100%;display:block}
.d-app:hover i{transform:scale(1.05)} .d-app:active i{transform:scale(.94)}
.d-app.shake i{animation:dshake .4s}
@keyframes dshake{25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}
.d-dock{position:absolute;left:14px;right:14px;bottom:26px;height:92px;border-radius:32px;background:rgba(255,255,255,.28);backdrop-filter:blur(18px);display:grid;grid-template-columns:repeat(4,1fr);align-items:center;justify-items:center}
.d-dock .d-app span{display:none}
.d-home{position:absolute;bottom:8px;left:50%;width:134px;height:5px;margin-left:-67px;border-radius:3px;background:rgba(0,0,0,.55);z-index:6;cursor:pointer}
.d-toast{position:absolute;top:60px;left:20px;right:20px;padding:12px 14px;border-radius:18px;background:rgba(255,255,255,.92);font:500 13px Geist,system-ui,sans-serif;color:#222;opacity:0;transform:translateY(-8px);transition:.3s;z-index:7}
.d-toast.on{opacity:1;transform:none}
.d-appview{position:absolute;inset:0;background:#fff;z-index:5;display:none;flex-direction:column}
.d-appview.on{display:flex}
.d-appview iframe{flex:1;border:0;width:100%;padding-top:48px;background:#0d0d12}
.d-appview .d-load2{position:absolute;inset:0;display:grid;place-items:center;font:500 14px Geist,system-ui,sans-serif;color:#9a96ad;background:#0d0d12;pointer-events:none;transition:opacity .4s}
.d-close{position:absolute;right:-64px;top:6px;width:44px;height:44px;border-radius:50%;background:rgba(255,255,255,.9);display:grid;place-items:center;cursor:pointer;font:500 20px Geist,system-ui;color:#111;border:0}
.d-phint{position:absolute;left:-250px;top:40px;width:210px;font:400 13px/1.45 Geist,system-ui,sans-serif;color:#fff;opacity:.9}
.d-phint b{font-weight:600}
@media (max-width:820px){.d-phint{display:none}}
`;

const ICON = {
  arrow: '<svg viewBox="0 0 32 32" fill="currentColor"><rect x="10" y="5" width="18" height="5" rx="2.5"/><rect x="4" y="13.5" width="18" height="5" rx="2.5"/><rect x="10" y="22" width="18" height="5" rx="2.5"/></svg>',
  sun: '<svg viewBox="0 0 24 24" fill="#ffe27a"><circle cx="12" cy="12" r="5"/><g stroke="#ffe27a" stroke-width="2" stroke-linecap="round"><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></g></svg>',
  map: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2"><path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/></svg>',
  music: '<svg viewBox="0 0 24 24" fill="#fff"><path d="M9 18a3 3 0 11-2-2.8V5l12-2v11a3 3 0 11-2-2.8V6.3L9 7.6z"/></svg>',
  cam: '<svg viewBox="0 0 24 24" fill="#333"><path d="M4 7h3l2-2h6l2 2h3v12H4z"/><circle cx="12" cy="13" r="3.5" fill="#bbb"/></svg>',
  photo: '<svg viewBox="0 0 24 24"><circle cx="12" cy="7" r="4" fill="#f9b233"/><circle cx="17" cy="12" r="4" fill="#ea5b3a" opacity=".85"/><circle cx="12" cy="17" r="4" fill="#7a5cff" opacity=".85"/><circle cx="7" cy="12" r="4" fill="#38c46b" opacity=".85"/></svg>',
  note: '<svg viewBox="0 0 24 24" fill="none" stroke="#8a6d1e" stroke-width="1.8"><path d="M6 8h12M6 12h12M6 16h8"/></svg>',
  msg: '<svg viewBox="0 0 24 24" fill="#fff"><path d="M12 4c5 0 9 3.1 9 7s-4 7-9 7c-1 0-2-.1-2.9-.4L5 19l1.2-3.2C4.2 14.5 3 12.9 3 11c0-3.9 4-7 9-7z"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2"><circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/></svg>',
  heart: '<svg viewBox="0 0 24 24" fill="#ff3b5c"><path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="#555" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/></svg>',
  phone: '<svg viewBox="0 0 24 24" fill="#fff"><path d="M6.6 10.8a15 15 0 006.6 6.6l2.2-2.2a1 1 0 011-.25 11.4 11.4 0 003.6.6 1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.6 3.6a1 1 0 01-.25 1z"/></svg>',
  web: '<svg viewBox="0 0 24 24" fill="none" stroke="#1a73e8" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/></svg>',
  cal: '<svg viewBox="0 0 24 24"><text x="12" y="9" text-anchor="middle" font-size="5" fill="#e33" font-family="system-ui" font-weight="700">FRI</text><text x="12" y="19.5" text-anchor="middle" font-size="11" fill="#111" font-family="system-ui">12</text></svg>',
};

/** Das echte App-Logo (wie web/public/icon.svg): Himmel, Wolken, rosa Stern mit Schweif. Students mit lila Himmel. */
const logo = (top: string, bottom: string) => 'data:image/svg+xml,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient><linearGradient id="t" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFB3CF"/><stop offset="1" stop-color="#FF6FA8"/></linearGradient><linearGradient id="l" x1="84" y1="150" x2="214" y2="218" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#FFF" stop-opacity="0"/><stop offset="1" stop-color="#FFF" stop-opacity=".95"/></linearGradient></defs><rect width="512" height="512" fill="url(#s)"/><g fill="#FFF"><ellipse cx="150" cy="392" rx="96" ry="40"/><circle cx="130" cy="366" r="44"/><circle cx="186" cy="356" r="56"/></g><g fill="#FFF" opacity=".8"><ellipse cx="396" cy="414" rx="72" ry="28"/><circle cx="406" cy="392" r="36"/></g><path d="M84 150 L214 218" stroke="url(#l)" stroke-width="12" stroke-linecap="round"/><path d="M290 96c9 76 50 117 126 126-76 9-117 50-126 126-9-76-50-117-126-126 76-9 117-50 126-126z" fill="url(#t)"/></svg>`);
const LOGO = { life: logo('#9CCBFF', '#E9F3FF'), students: logo('#9EA0FF', '#E8E8FF') };

type App = { id: string; name: string; icon: string; bg: string; color?: string };

export interface PhoneOptions { edition: 'life' | 'students'; urls: { life: string; students: string }; onOpen(): void; onClose(): void; onGetStella(): void; }

export class Phone {
  wrap = document.createElement('div');
  open = false;
  private view: HTMLDivElement;
  private frame: HTMLIFrameElement | null = null;
  private toast: HTMLDivElement;

  constructor(parent: HTMLElement, private o: PhoneOptions) {
    if (!document.getElementById('dream-phone-style')) { const s = document.createElement('style'); s.id = 'dream-phone-style'; s.textContent = CSS; document.head.appendChild(s); }
    const apps: App[] = [
      { id: 'weather', name: 'Weather', icon: ICON.sun, bg: 'linear-gradient(160deg,#4fa3ff,#1f6fe0)' },
      { id: 'maps', name: 'Maps', icon: ICON.map, bg: 'linear-gradient(160deg,#5fd18b,#2a9d8f)' },
      { id: 'music', name: 'Music', icon: ICON.music, bg: 'linear-gradient(160deg,#ff6b8b,#f72e5c)' },
      { id: 'camera', name: 'Camera', icon: ICON.cam, bg: 'linear-gradient(160deg,#e9e9ee,#b9b9c2)' },
      { id: 'photos', name: 'Photos', icon: ICON.photo, bg: '#fff' },
      { id: 'notes', name: 'Notes', icon: ICON.note, bg: 'linear-gradient(180deg,#ffd75e 0 26%,#fffdf3 26%)' },
      { id: 'calendar', name: 'Calendar', icon: ICON.cal, bg: '#fff' },
      { id: 'clock', name: 'Clock', icon: ICON.clock, bg: '#111' },
      { id: 'health', name: 'Health', icon: ICON.heart, bg: '#fff' },
      { id: 'students', name: 'Stella Students', icon: `<img src="${LOGO.students}" alt="">`, bg: 'logo' },
      { id: 'settings', name: 'Settings', icon: ICON.gear, bg: 'linear-gradient(160deg,#e6e6ea,#b8b8c0)' },
      { id: 'get', name: 'Get Stella', icon: ICON.arrow, bg: 'linear-gradient(160deg,#ffffff,#e9e6f2)', color: '#111' },
      { id: 'stella', name: 'Stella', icon: `<img src="${LOGO.life}" alt="">`, bg: 'logo' },
    ];
    // Stella nicht ganz vorne: man soll sie suchen
    const order = o.edition === 'students'
      ? ['weather', 'maps', 'music', 'camera', 'photos', 'notes', 'calendar', 'clock', 'health', 'settings', 'students', 'get', 'stella']
      : ['weather', 'maps', 'music', 'camera', 'photos', 'notes', 'calendar', 'clock', 'stella', 'health', 'settings', 'students', 'get'];
    const dock: App[] = [
      { id: 'call', name: 'Phone', icon: ICON.phone, bg: 'linear-gradient(160deg,#5fe07a,#27b14a)' },
      { id: 'web', name: 'Browser', icon: ICON.web, bg: '#fff' },
      { id: 'messages', name: 'Messages', icon: ICON.msg, bg: 'linear-gradient(160deg,#5fe07a,#27b14a)' },
      { id: 'music2', name: 'Music', icon: ICON.music, bg: 'linear-gradient(160deg,#ff6b8b,#f72e5c)' },
    ];
    const btn = (a: App) => `<button class="d-app" data-app="${a.id}" aria-label="${a.name}">${a.bg === 'logo' ? `<i class="logo">${a.icon}</i>` : `<i style="background:${a.bg};color:${a.color ?? '#fff'}">${a.icon}</i>`}<span>${a.name}</span></button>`;
    this.wrap.className = 'd-phone-wrap';
    this.wrap.innerHTML = `
      <div class="d-phone" role="dialog" aria-label="Your phone">
        <div class="d-phint"><b>Your phone.</b><br>Find <b>Stella</b> and try her yourself (free guest version).<br><br>Open <b>Get Stella</b> to wake up and get back to the website.</div>
        <button class="d-close" aria-label="Put the phone away">✕</button>
        <div class="d-scr">
          <div class="island"></div>
          <div class="bar"><span>9:41</span><span>●●● 100%</span></div>
          <div class="d-grid">${order.map((id) => btn(apps.find((a) => a.id === id)!)).join('')}</div>
          <div class="d-dock">${dock.map(btn).join('')}</div>
          <div class="d-toast"></div>
          <div class="d-appview"><div class="d-load2">Opening Stella…</div></div>
          <div class="d-home" title="Home"></div>
        </div>
      </div>`;
    parent.appendChild(this.wrap);
    this.view = this.wrap.querySelector('.d-appview')!;
    this.toast = this.wrap.querySelector('.d-toast')!;
    this.wrap.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t === this.wrap || t.closest('.d-close')) return this.hide();
      if (t.closest('.d-home')) return this.home();
      const app = t.closest('.d-app') as HTMLElement | null;
      if (app) this.launch(app.dataset.app!, app);
    });
    addEventListener('resize', this.fit);
    this.fit();
  }

  private fit = () => {
    const s = Math.min(1, (innerHeight - 60) / 844, (innerWidth - 40) / 390);
    this.wrap.style.setProperty('--ps', s.toFixed(3));
  };

  show() { this.open = true; this.wrap.classList.add('on'); this.o.onOpen(); }
  hide() { this.open = false; this.wrap.classList.remove('on'); this.home(); this.o.onClose(); }
  toggle() { if (this.open) this.hide(); else this.show(); }

  private home() {
    this.view.classList.remove('on');
    if (this.frame) { this.frame.remove(); this.frame = null; }
    (this.view.querySelector('.d-load2') as HTMLElement).style.opacity = '1';
  }

  private launch(id: string, el: HTMLElement) {
    if (id === 'get') { this.hide(); this.o.onGetStella(); return; }
    if (id === 'stella' || id === 'students') {
      const url = id === 'stella' ? this.o.urls.life : this.o.urls.students;
      this.frame = document.createElement('iframe');
      this.frame.src = url;
      this.frame.title = id === 'stella' ? 'Stella (guest)' : 'Stella for Students (guest)';
      this.frame.allow = 'clipboard-write';
      this.frame.referrerPolicy = 'strict-origin-when-cross-origin';
      this.frame.onload = () => { (this.view.querySelector('.d-load2') as HTMLElement).style.opacity = '0'; };
      this.view.appendChild(this.frame);
      this.view.classList.add('on');
      return;
    }
    el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
    this.say(id === 'web' ? 'No need to browse — you’re dreaming. Try Stella instead.' : 'Just a dream app. Try Stella — she’s real.');
  }

  private say(t: string) {
    this.toast.textContent = t;
    this.toast.classList.add('on');
    clearTimeout((this as unknown as { tt: number }).tt);
    (this as unknown as { tt: number }).tt = window.setTimeout(() => this.toast.classList.remove('on'), 2200);
  }

  dispose() { removeEventListener('resize', this.fit); this.wrap.remove(); }
}
