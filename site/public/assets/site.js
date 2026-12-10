(function () {
  // Bewegung läuft immer, auch wenn das System „Bewegung reduzieren“ meldet (Windows: Animationseffekte aus – Chrome gibt das weiter).
  // Nur das Neigen des Handys zum Cursor bleibt dann aus.
  var reduce = false;
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  // Kopfzeile: Hintergrund erst nach dem Scrollen
  var nav = $('.nav');
  var onScroll = function () { if (nav) nav.classList.toggle('scrolled', window.scrollY > 24); };
  onScroll(); addEventListener('scroll', onScroll, { passive: true });

  // Einblenden: nur, was beim Laden unterhalb des Bildschirms liegt, wird versteckt
  var vh = window.innerHeight;
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { threshold: 0.12 }) : null;
  $$('[data-reveal]').forEach(function (el) {
    if (!io || reduce || el.getBoundingClientRect().top < vh * 0.92) return;
    el.classList.add('pre'); io.observe(el);
  });

  // Lichtkegel unter dem Cursor
  $$('.spot').forEach(function (el) {
    el.addEventListener('pointermove', function (e) {
      var r = el.getBoundingClientRect();
      el.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      el.style.setProperty('--my', (e.clientY - r.top) + 'px');
    });
  });

  // Text füllt sich beim Scrollen Wort für Wort
  $$('.fill').forEach(function (p) {
    var words = p.textContent.trim().split(/\s+/);
    p.setAttribute('aria-label', p.textContent.trim());
    p.innerHTML = words.map(function (w) { return '<span class="w" aria-hidden="true">' + w + '</span>'; }).join(' ');
    var spans = $$('.w', p);
    var update = function () {
      var r = p.getBoundingClientRect();
      var t = (window.innerHeight * 0.85 - r.top) / (r.height + window.innerHeight * 0.35);
      t = Math.max(0, Math.min(1, t));
      if (reduce) t = 1;
      var n = Math.round(t * spans.length);
      spans.forEach(function (s, i) { s.classList.toggle('on', i < n); });
    };
    update(); addEventListener('scroll', update, { passive: true }); addEventListener('resize', update);
  });

  // Handy neigt sich zum Cursor
  $$('.tilt').forEach(function (el) {
    if (calm || !matchMedia('(hover: hover)').matches) return;
    var host = el.closest('[data-tilt-host]') || el;
    host.addEventListener('pointermove', function (e) {
      var r = host.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      el.style.transform = 'perspective(1400px) rotateY(' + (x * 14) + 'deg) rotateX(' + (-y * 10) + 'deg)';
    });
    host.addEventListener('pointerleave', function () { el.style.transform = ''; });
  });

  // Hero: feine Linien folgen einem Strömungsfeld, der Cursor lenkt sie ab
  var cv = $('.hero canvas');
  if (cv && cv.getContext) {
    // Jede Linie merkt sich ihre letzten Punkte und wird pro Bild neu gezeichnet; der Hintergrund wird jedes Mal ganz schwarz gefüllt.
    // (Früher: halbtransparentes Übermalen – das ließ durch Rundung mit der Zeit einen grauen Schleier zurück.)
    var TAIL = 26;
    var ctx = cv.getContext('2d'), dpr = Math.min(window.devicePixelRatio || 1, 2), W = 0, H = 0, P = [], t = 0, mx = -999, my = -999, run = true;
    var N = matchMedia('(max-width: 700px)').matches ? 380 : 800;
    var rand = (function (s) { return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; })(7);
    var size = function () {
      var r = cv.parentElement.getBoundingClientRect(); W = r.width; H = r.height;
      cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090B'; ctx.fillRect(0, 0, W, H);
      P = []; for (var i = 0; i < N; i++) P.push({ x: rand() * W, y: rand() * H, h: [], life: rand() * 200 });
    };
    var tail = function (h, from, to, alpha) {
      if (to - from < 4) return;
      ctx.strokeStyle = 'rgba(255,255,255,' + alpha + ')';
      ctx.beginPath(); ctx.moveTo(h[from], h[from + 1]);
      for (var k = from + 2; k < to; k += 2) ctx.lineTo(h[k], h[k + 1]);
      ctx.stroke();
    };
    var field = function (x, y) {
      return Math.sin(x * 0.0021 + t * 0.35) * Math.cos(y * 0.0026 - t * 0.28) * 3.4 + Math.sin((x + y) * 0.0011 + t * 0.2) * 1.6;
    };
    var step = function () {
      ctx.fillStyle = '#09090B'; ctx.fillRect(0, 0, W, H);
      ctx.lineWidth = 0.7; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (var i = 0; i < P.length; i++) {
        var p = P[i], a = field(p.x, p.y);
        var dx = p.x - mx, dy = p.y - my, d2 = dx * dx + dy * dy;
        if (d2 < 22000) a += (1 - d2 / 22000) * 2.2;
        if (!p.h.length) p.h.push(p.x, p.y);
        p.x += Math.cos(a) * 1.5; p.y += Math.sin(a) * 1.5; p.life++;
        p.h.push(p.x, p.y);
        if (p.h.length > TAIL * 2) p.h.splice(0, 2);
        // Ein- und Ausblenden am Anfang und Ende des Lebens, hinterer Teil der Linie schwächer
        var fade = Math.min(1, p.life / 40, (420 - p.life) / 40);
        var al = (0.14 + 0.26 * Math.abs(Math.sin(p.life * 0.02))) * Math.max(0, fade);
        var mid = (p.h.length / 2 | 0) & ~1;
        tail(p.h, 0, mid + 2, (al * 0.35).toFixed(3));
        tail(p.h, mid, p.h.length, al.toFixed(3));
        var edge = p.x < 0 || p.x > W || p.y < 0 || p.y > H;
        if (edge || p.life > 420) { p.x = rand() * W; p.y = rand() * H; p.h = []; p.life = 0; }
      }
      t += 0.012;
    };
    size();
    for (var s = 0; s < 170; s++) step();
    {
      var loop = function () { if (run) step(); requestAnimationFrame(loop); };
      new IntersectionObserver(function (es) { run = es[0].isIntersecting; }).observe(cv);
      cv.parentElement.addEventListener('pointermove', function (e) { var r = cv.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; });
      cv.parentElement.addEventListener('pointerleave', function () { mx = my = -999; });
      requestAnimationFrame(loop);
    }
    var rt; addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(size, 200); });
  }
})();


/* Live-Handy: die Stella-App als echte, klickbare Oberfläche statt Screenshot.
   <div class="phone live" data-app="stella|students" data-tab="chat" data-auto data-start="0" data-chips="id"></div>
   data-auto: spielt die Beispiele nacheinander ab, solange das Handy zu sehen ist
   data-start: spielt einmal ein bestimmtes Beispiel, sobald das Handy zu sehen ist
   data-chips: Id eines Containers mit .chip-Elementen, die Stellas Aktionen anzeigen
   Knöpfe mit data-say="2" data-for="phone-id" starten ein Beispiel von außen. */
(function () {
  var I = {
    star: '<path d="M12 2.6c.8 5 3.4 7.6 8.4 8.4-5 .8-7.6 3.4-8.4 8.4-.8-5-3.4-7.6-8.4-8.4 5-.8 7.6-3.4 8.4-8.4Z"/>',
    chat: '<path d="M20 11.5a8 8 0 0 1-11.6 7.1L4 20l1.4-4.2A8 8 0 1 1 20 11.5Z"/>',
    cal: '<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8"/>',
    inbox: '<path d="M3.5 13.5 6 5.5h12l2.5 8v5a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5Z"/><path d="M3.5 13.5H8l1.5 2.5h5l1.5-2.5h4.5"/>',
    book: '<path d="M6 3.5h12v17H6A1.5 1.5 0 0 1 4.5 19V5A1.5 1.5 0 0 1 6 3.5Z"/><path d="M8.5 8h6"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
    camera: '<path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2.2l1.5-2.2h5.6L16.3 7h2.2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5Z"/><circle cx="12" cy="13" r="3.4"/>',
    up: '<path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    history: '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4v4.5H9"/><path d="M12 8v4.5l3 2"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    sparkles: '<path d="M10 4c.5 3.6 2.4 5.5 6 6-3.6.5-5.5 2.4-6 6-.5-3.6-2.4-5.5-6-6 3.6-.5 5.5-2.4 6-6Z"/><path d="M18 14.5c.2 1.6 1 2.4 2.5 2.5-1.5.2-2.3 1-2.5 2.5-.2-1.5-1-2.3-2.5-2.5 1.5-.1 2.3-.9 2.5-2.5Z"/>',
    mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="m4.5 7 7.5 6 7.5-6"/>',
    cart: '<path d="M3.5 4.5h2l2 10.5h10.5l2-7.5H7"/><circle cx="9" cy="19" r="1.3"/><circle cx="17" cy="19" r="1.3"/>',
    pencil: '<path d="M15.5 4.5 19.5 8.5 8.5 19.5H4.5v-4Z"/><path d="M13 7l4 4"/>',
    cards: '<rect x="3.5" y="7" width="13" height="13" rx="2.5"/><path d="M8 4h10.5A2 2 0 0 1 20.5 6v10.5"/>',
    pin: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11Z"/><circle cx="12" cy="10" r="2.3"/>',
    bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15Z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
    trash: '<path d="M5 7h14M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
    news: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M7.5 9h9M7.5 12.5h9M7.5 16h5"/>',
    photo: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="m4 17 5-4.5 4 3.5 3-2.5 4.5 3.5"/>'
  };
  var ic = function (n, cls) { return '<svg class="sp-i' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (I[n] || '') + '</svg>'; };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var node = function (html) { var d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; };
  var STATUS = '<svg viewBox="0 0 74 14" aria-hidden="true"><rect x="0" y="9" width="3.2" height="5" rx="1"/><rect x="5" y="6.5" width="3.2" height="7.5" rx="1"/><rect x="10" y="4" width="3.2" height="10" rx="1"/><rect x="15" y="1.5" width="3.2" height="12.5" rx="1"/>' +
    '<path d="M30 4.4a11 11 0 0 1 14 0l-1.5 1.7a8.8 8.8 0 0 0-11 0Zm2.9 3.2a6.6 6.6 0 0 1 8.2 0l-1.6 1.8a4.3 4.3 0 0 0-5 0Zm2.9 3.2a2.2 2.2 0 0 1 2.4 0L37 12.6Z"/>' +
    '<rect x="49.5" y="1.5" width="21" height="11" rx="3.2" fill="none" stroke="currentColor" stroke-opacity=".4"/><rect x="51.5" y="3.5" width="17" height="7" rx="1.8"/><rect x="71.5" y="5" width="1.6" height="4" rx=".8" opacity=".4"/></svg>';
  var DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], DATES = [7, 8, 9, 10, 11, 12, 13], TODAY = 3;

  // Inhalte der beiden Apps (auf Englisch wie die Website)
  var APPS = {
    stella: {
      ph: 'Message Stella …',
      tabs: [['today', 'Today', 'star'], ['chat', 'Chat', 'chat'], ['planner', 'Planner', 'cal'], ['goals', 'Goals', 'target'], ['inbox', 'Inbox', 'inbox']],
      say: [
        { q: 'Weekly reminder', ic: 'bell', u: 'Remind me every Monday at 8 to take out the bins.',
          b: ['Done. Every Monday at 08:00 I’ll remind you: “Take out the bins”.'],
          card: { ic: 'cal', t: 'Weekly reminder · Mondays, 08:00' }, chip: ['Mon 08:00', 'Take out the bins', 'Repeats weekly'] },
        { q: 'Plan my report', ic: 'sparkles', u: 'The quarterly report is due Friday. I need about three hours.',
          b: ['On it. I found two free slots and split the work: Wednesday 16:00–17:30 and Thursday 10:30–12:00.', 'If anything is still open on Thursday evening, I’ll remind you.'],
          card: { ic: 'sparkles', tone: 'pink', t: 'Add 2 work blocks to your planner?', st: 'ask' }, chip: ['Thu 10:30', 'Quarterly report', 'Planned by Stella'] },
        { q: 'Check my mail', ic: 'mail', u: 'Anything important in my mail?',
          b: ['Two things. Your landlord needs the meter reading by Friday, so I put it in your planner.', 'And Lisa asked if you’re free on Saturday. I drafted a reply for you.'],
          card: { ic: 'mail', t: 'Reply to Lisa: “Saturday works! 7 pm?”', st: 'ask', yes: 'Send' }, chip: ['Fri', 'Meter reading', 'From your inbox'] },
        { q: 'Italian on Friday', ic: 'pin', u: 'Find an Italian place for Friday at eight.',
          b: ['Three places nearby are open at 20:00. The closest, Da Marco, is 450 m away.', 'The booking links are below. I can’t see free tables, so please check when you book.'],
          card: { ic: 'pin', tone: 'green', t: 'Da Marco · Trattoria Lupo · Pane & Vino', s: 'Open at 20:00', undo: 'Links' }, chip: ['Fri 20:00', 'Da Marco', '450 m away'] },
        { q: 'Shopping list', ic: 'cart', voice: 1, u: 'Put milk, eggs and coffee on the shopping list.',
          b: ['Added to your shopping list: milk, eggs, coffee.'],
          card: { ic: 'cart', tone: 'pink', t: 'Shopping list · 3 items added' }, chip: ['3 items', 'Shopping list', 'Added by voice'] }
      ],
      plan: [
        [{ t: '08:00', n: 'Take out the bins', s: 'Reminder · every Monday', ic: 'bell', task: 1, done: 1 }, { t: '12:30', e: '13:30', n: 'Lunch with Lisa', s: 'Café Lindner', ic: 'pin', c: 'green' }],
        [{ t: '09:00', e: '10:00', n: 'Dentist', s: 'Dr. Wagner Practice', ic: 'cal' }, { t: '18:30', e: '19:15', n: 'Running', s: 'Goal · 1 of 3 this week', ic: 'target', c: 'green', task: 1, done: 1 }],
        [{ t: '16:00', e: '17:30', n: 'Quarterly report', s: 'Planned by Stella', ic: 'sparkles', c: 'pink', task: 1, done: 1 }, { t: '18:30', e: '19:15', n: 'Running', s: 'Goal · 2 of 3 this week', ic: 'target', c: 'green', task: 1, done: 1 }],
        [{ t: '09:30', e: '10:00', n: 'Team stand-up', s: 'Video call', ic: 'cal' }, { t: '10:30', e: '12:00', n: 'Quarterly report', s: 'Planned by Stella', ic: 'sparkles', c: 'pink', task: 1 }, { t: '14:00', n: 'Meter reading', s: 'From your inbox · due Fri', ic: 'mail', c: 'amber', task: 1 }, { t: '21:00', n: 'Call Mum', s: 'Reminder', ic: 'bell', task: 1 }],
        [{ t: '17:00', n: 'Send quarterly report', s: 'Deadline', ic: 'bell', c: 'pink', task: 1, tag: 'Due' }, { t: '20:00', n: 'Dinner at Da Marco', s: 'Table for two', ic: 'pin', c: 'green' }],
        [{ t: '10:00', n: 'Farmers market', s: 'Shopping list · 3 items', ic: 'cart', c: 'pink' }, { t: '19:00', n: 'Lisa’s birthday', s: 'Bring the present', ic: 'star' }],
        []
      ],
      planBtn: 'Plan my week', planToast: 'Stella found time for 2 tasks',
      planAdd: [[5, { t: '11:00', e: '11:45', n: 'Running', s: 'Planned by Stella · goal 3 of 3', ic: 'sparkles', c: 'pink', task: 1 }], [6, { t: '15:00', e: '16:00', n: 'Tax return, part 1', s: 'Planned by Stella', ic: 'sparkles', c: 'pink', task: 1 }]],
      focus: { ini: 'PM', col: '#F5A524', from: 'Property management', time: '08:12', sub: 'Meter reading by Friday', sum: 'They need your water meter reading by Friday. It takes two minutes.', btn: 'Add to planner', toast: 'Added to Friday in your planner' },
      mail: {
        important: [['Lisa Becker', 'LB', '#7B61FF', 'Saturday?', 'Are you free on Saturday evening? We could …', '09:12', 'Reply drafted', 'blue'], ['Dr. Wagner Practice', 'DW', '#14A38B', 'Appointment confirmed', 'Your appointment on Tue, 15 Dec at 10:30 …', '08:40', 'In planner', 'green'], ['Rail booking', 'RB', '#E5484D', 'Your ticket to Hamburg', 'Fri, 18 Dec, 07:42 · seat 54, car 7 …', 'Yesterday', 'In planner', 'green']],
        other: [['Northwind Bank', 'NB', '#2F6FE4', 'Your December statement', 'Your statement is ready to view …', '07:02'], ['Gym Pulse', 'GP', '#FF7A45', 'New class times', 'From January, yoga starts at 18:30 …', 'Mon'], ['Book Club', 'BC', '#8E6CEF', 'Next meeting', 'We are reading “The Overstory” …', 'Sun']],
        news: [['Weekend Deals', 'WD', '#F04F8B', 'Up to 50% off winter coats', 'Only this weekend, while stocks last …', '06:30'], ['Daily Digest', 'DD', '#334155', '5 stories picked for you', 'Why cities are planting tiny forests …', '05:10'], ['Travel Club', 'TC', '#0EA5E9', 'Flights from €29', 'Winter escapes you can still book …', 'Tue']],
        bin: [['Prize Draw', 'PD', '#94A3B8', 'You could win 10 million!', 'Claim your free ticket now …', 'Yesterday', 'Moved by Stella', 'gray'], ['Shop Now', 'SN', '#94A3B8', 'Last chance!!!', 'Your basket is waiting …', 'Mon', 'Moved by Stella', 'gray']]
      },
      hello: 'Good morning, Alex!',
      due: [['bell', '', 'Call Mum', '21:00'], ['mail', 'amber', 'Meter reading', 'From your inbox'], ['sparkles', 'pink', 'Quarterly report', '10:30–12:00 · planned by Stella']],
      news: [['Cities plant tiny forests to cool streets', 'Science · 2 min'], ['Rail strike called off before the holidays', 'Germany · 1 min'], ['New battery lasts twice as long in cold weather', 'Tech · 2 min']]
    },
    students: {
      ph: 'Message Stella …',
      tabs: [['today', 'Today', 'star'], ['chat', 'Chat', 'chat'], ['planner', 'Planner', 'cal'], ['learn', 'Learn', 'book'], ['inbox', 'Inbox', 'inbox']],
      say: [
        { q: 'Solve my homework', ic: 'pencil', photo: 1, u: 'Here’s my worksheet. Can you do exercise 3?',
          b: ['Sure. f(x) = 3x² − 4x + 1, so f′(x) = 6x − 4, and the slope at x = 2 is 8.', 'I wrote the full solution as a notebook page in your handwriting.'],
          card: { ic: 'pencil', t: 'Maths p. 84, exercise 3 · solved', s: 'In your notebook' }, chip: ['Maths', 'Exercise 3 solved', 'Notebook page ready'] },
        { q: 'Plan my test', ic: 'sparkles', u: 'Chemistry test on Friday: redox reactions and the periodic table.',
          b: ['Good luck already! I spread four 40-minute sessions over your free afternoons.', 'The first one is today at 17:00, with a short break in the middle.'],
          card: { ic: 'sparkles', tone: 'pink', t: 'Study plan · 4 sessions until Thursday', st: 'ask' }, chip: ['Fri', 'Chemistry test', 'Study plan ready'] },
        { q: 'Make flashcards', ic: 'cards', u: 'Make flashcards from my biology notes.',
          b: ['Done: 18 cards on cell biology from your notes.', '6 of them are due today. Want to start now?'],
          card: { ic: 'cards', tone: 'violet', t: 'Flashcards · Cell biology · 18 cards' }, chip: ['18 cards', 'Cell biology', '6 due today'] },
        { q: 'Anything cancelled?', ic: 'cal', u: 'Is anything cancelled tomorrow?',
          b: ['Yes. Physics in period 4 is cancelled, and Maths moves to room B204.', 'So your day ends 50 minutes earlier.'],
          card: { ic: 'cal', t: 'Timetable · 2 changes tomorrow', s: 'From your timetable', undo: 'Show' }, chip: ['Tomorrow', 'Physics cancelled', 'Room change in Maths'] }
      ],
      plan: [
        [{ t: '07:55', e: '08:45', n: 'Maths', s: 'Room B110', ic: 'book' }, { t: '08:50', e: '09:40', n: 'English', s: 'Room A12', ic: 'book' }, { t: '16:00', n: 'English homework', s: 'p. 45 · due Wed', ic: 'pencil', c: 'violet', task: 1, done: 1 }],
        [{ t: '07:55', e: '08:45', n: 'Biology', s: 'Lab 2', ic: 'book' }, { t: '17:00', e: '17:40', n: 'Study: Biology', s: 'Flashcards · 12 cards', ic: 'cards', c: 'pink', task: 1, done: 1 }],
        [{ t: '07:55', e: '09:40', n: 'Chemistry', s: 'Lab 1 · double lesson', ic: 'book' }, { t: '18:00', n: 'Hand in English homework', s: 'Done in time', ic: 'pencil', c: 'violet', task: 1, done: 1 }],
        [{ t: '07:55', e: '08:45', n: 'History', s: 'Room A12', ic: 'book' }, { t: '08:50', e: '09:40', n: 'Spanish', s: 'Room A12', ic: 'book' }, { t: '09:55', e: '10:45', n: 'Maths', s: 'Room B204', ic: 'book', tag: 'Room change', tagc: 'blue' }, { t: '10:50', e: '11:40', n: 'Physics', s: 'Mr Brandt', ic: 'book', c: 'gray', x: 1, tag: 'Cancelled' }, { t: '15:00', n: 'Physics homework', s: 'Forces worksheet · due Fri', ic: 'pencil', c: 'violet', task: 1 }, { t: '17:00', e: '17:40', n: 'Study: Chemistry', s: 'Session 1 of 4 · planned by Stella', ic: 'sparkles', c: 'pink', task: 1 }],
        [{ t: '07:55', e: '08:45', n: 'Chemistry test', s: 'Redox, periodic table', ic: 'star', c: 'pink', tag: 'Test' }, { t: '08:50', e: '09:40', n: 'Spanish', s: 'Room A12', ic: 'book' }],
        [{ t: '11:00', e: '11:40', n: 'Spanish flashcards', s: '9 cards due', ic: 'cards', c: 'pink', task: 1 }],
        []
      ],
      planBtn: 'Study plan', planToast: 'Stella planned 2 study sessions',
      planAdd: [[5, { t: '14:00', e: '14:40', n: 'Study: Chemistry', s: 'Session 3 of 4 · planned by Stella', ic: 'sparkles', c: 'pink', task: 1 }], [6, { t: '16:00', e: '16:40', n: 'Study: Chemistry', s: 'Session 4 of 4 · planned by Stella', ic: 'sparkles', c: 'pink', task: 1 }]],
      focus: { ini: 'MK', col: '#6D4AFF', from: 'Ms Keller · Maths', time: '07:31', sub: 'Test moved to Thursday', sum: 'The maths test is now on Thursday. I can move your study sessions so they still fit.', btn: 'Update study plan', toast: 'Study plan moved to Thursday' },
      mail: {
        important: [['School office', 'SO', '#14A38B', 'Parent-teacher evening', 'Thursday, 17 Dec from 17:00 …', '09:02', 'In planner', 'green'], ['Ms Keller', 'MK', '#6D4AFF', 'Worksheet for Monday', 'Please bring the worksheet on …', '07:31', 'Homework added', 'blue']],
        other: [['Library', 'LI', '#F5A524', 'Your loan is due soon', '“Cell biology basics” is due on …', 'Mon'], ['Sports club', 'SC', '#FF7A45', 'Training moves to Tuesday', 'From next week we train on …', 'Sun']],
        news: [['Study Deals', 'SD', '#F04F8B', 'Student discount on laptops', 'Save up to 20% this week …', '06:30'], ['Exam Tips Weekly', 'ET', '#334155', 'How to plan your revision', 'Five habits that actually help …', 'Tue']],
        bin: [['Prize Draw', 'PD', '#94A3B8', 'You have won a phone!', 'Claim your prize now …', 'Yesterday', 'Moved by Stella', 'gray']]
      },
      hello: 'Good morning, Alex!',
      lessons: [['07:55–08:45', 'History', '#8DB6F0'], ['08:50–09:40', 'Spanish', '#8DB6F0'], ['09:55–10:45', 'Maths', '#7FC8C8', 'B204'], ['10:50–11:40', 'Physics', '#F5B451', 'Cancelled', 1]],
      due: [['pencil', 'pink', 'Physics homework', 'Forces worksheet'], ['book', 'violet', 'English', 'p. 45 exercises 2–4'], ['bell', 'pink', 'Take vitamins', '']],
      cards: [['el ayuntamiento', 'the town hall'], ['la cosecha', 'the harvest'], ['aprovechar', 'to make use of'], ['sin embargo', 'however'], ['el desarrollo', 'the development']]
    }
  };

  function Phone(el) {
    var key = el.getAttribute('data-app') === 'students' ? 'students' : 'stella';
    var A = this.A = JSON.parse(JSON.stringify(APPS[key]));
    var me = this;
    this.el = el; this.key = key; this.tok = 0; this.timers = []; this.next = 0; this.ci = 0; this.busy = false; this.visible = false;
    this.auto = el.hasAttribute('data-auto'); this.day = TODAY; this.mode = 'day'; this.filter = 'important'; this.planned = false;
    el.classList.add(key);
    var screen = el.querySelector('.screen');
    if (!screen) { screen = node('<div class="screen"><span class="shine"></span></div>'); el.appendChild(screen); }
    this.screen = screen;
    var ui = this.ui = node('<div class="sp' + (key === 'students' ? ' students' : '') + '"></div>');
    var tabs = A.tabs.map(function (t) { return '<button class="sp-tab" data-tab="' + t[0] + '">' + ic(t[2]) + t[1] + '</button>'; }).join('');
    ui.innerHTML =
      '<div class="sp-sky"><i class="sp-cloud k1"></i><i class="sp-cloud k2"></i><i class="sp-cloud k3"></i></div>' +
      '<div class="sp-sb"><span>9:41</span>' + STATUS + '</div>' +
      this.chatHTML() +
      '<section class="sp-v" data-v="planner"><div class="sp-scroll"></div></section>' +
      '<section class="sp-v" data-v="inbox"><div class="sp-scroll"></div></section>' +
      '<section class="sp-v" data-v="today"><div class="sp-scroll"></div></section>' +
      '<section class="sp-v" data-v="' + (key === 'students' ? 'learn' : 'goals') + '"><div class="sp-scroll"></div></section>' +
      '<nav class="sp-tabs">' + tabs + '</nav><div class="sp-toast"></div><span class="sp-home"></span>';
    screen.insertBefore(ui, screen.firstChild);
    var q = function (s) { return ui.querySelector(s); };
    this.$msgs = q('.sp-msgs'); this.$field = q('.sp-field'); this.$send = q('.sp-send'); this.$stt = q('.stt'); this.$quick = q('.sp-quick');
    this.renderPlanner(); this.renderInbox(); this.renderToday(); key === 'students' ? this.renderLearn() : this.renderGoals();
    this.show(el.getAttribute('data-tab') || 'chat');

    ui.addEventListener('click', function (e) { me.click(e); });
    this.fit();
    if ('ResizeObserver' in window) new ResizeObserver(function () { me.fit(); }).observe(screen);
    else addEventListener('resize', function () { me.fit(); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        var v = es[es.length - 1].isIntersecting;
        if (v === me.visible) return;
        me.visible = v;
        if (!v) return;
        var start = el.getAttribute('data-start');
        if (start != null && !me.started) { me.started = true; setTimeout(function () { me.play(+start); }, 700); }
        else me.kickSoon(1100);
      }, { threshold: 0.35 }).observe(el);
    }
  }
  var P = Phone.prototype;

  P.fit = function () {
    var w = this.screen.clientWidth, h = this.screen.clientHeight;
    if (!w) return;
    var s = w / 390;
    this.ui.style.transform = 'scale(' + s + ')';
    this.ui.style.height = (h / s) + 'px';
  };
  P.later = function (fn, ms) { var me = this, tok = this.tok; this.timers.push(setTimeout(function () { if (tok === me.tok) fn(); }, ms)); };
  P.toast = function (t) {
    var el = this.ui.querySelector('.sp-toast');
    el.textContent = t; el.classList.add('on'); clearTimeout(this.toastT);
    this.toastT = setTimeout(function () { el.classList.remove('on'); }, 2200);
  };
  P.show = function (name) {
    var ui = this.ui;
    if (!ui.querySelector('[data-v="' + name + '"]')) name = 'chat';
    this.tab = name;
    Array.prototype.forEach.call(ui.querySelectorAll('.sp-v'), function (v) { v.classList.toggle('on', v.getAttribute('data-v') === name); });
    Array.prototype.forEach.call(ui.querySelectorAll('.sp-tab'), function (t) { t.classList.toggle('on', t.getAttribute('data-tab') === name); });
  };

  // ---------- Chat ----------
  P.chatHTML = function () {
    var A = this.A;
    var cards = A.say.slice(0, 4).map(function (s, i) {
      return '<button class="sp-qc" data-say="' + i + '"><span class="sp-ico' + (s.card.tone ? ' ' + s.card.tone : '') + '">' + ic(s.ic) + '</span>' + esc(s.q) + '</button>';
    }).join('');
    var quick = A.say.map(function (s, i) { return '<button class="sp-q" data-say="' + i + '">' + ic(s.ic) + esc(s.q) + '</button>'; }).join('');
    return '<section class="sp-v sp-chat" data-v="chat">' +
      '<div class="sp-head"><span class="sp-av">' + ic('star') + '</span><span class="sp-who"><b>Stella</b><span class="sp-st"><i></i><span class="stt">online</span></span></span>' +
      '<button class="sp-hb" data-act="history" aria-label="All chats">' + ic('history') + '</button><button class="sp-new" data-act="new">' + ic('plus') + 'New chat</button></div>' +
      '<div class="sp-msgs">' + this.emptyHTML(cards) + '</div>' +
      '<div class="sp-quick" style="opacity:0">' + quick + '</div>' +
      '<div class="sp-comp"><button class="sp-cam" data-act="cam" aria-label="Photo">' + ic('camera') + '</button><div class="sp-field">' + esc(A.ph) + '</div><button class="sp-send" data-act="mic" aria-label="Voice">' + ic('mic') + '</button></div>' +
      '</section>';
  };
  P.emptyHTML = function (cards) {
    return '<div class="sp-empty"><span class="sp-av">' + ic('star') + '</span><h4>Hi, Alex!</h4><p>What’s on your mind? Write, talk or send a photo.</p><div class="sp-grid">' + cards + '</div></div>';
  };
  P.add = function (html) {
    var n = node(html); this.$msgs.appendChild(n);
    while (this.$msgs.children.length > 14) this.$msgs.removeChild(this.$msgs.firstChild);
    return n;
  };
  P.status = function (t) { this.$stt.textContent = t; };
  P.resetComposer = function () {
    this.$field.className = 'sp-field'; this.$field.textContent = this.A.ph;
    this.$send.className = 'sp-send'; this.$send.innerHTML = ic('mic');
  };
  P.stop = function () { this.tok++; this.timers.forEach(clearTimeout); this.timers = []; this.busy = false; };
  P.kickSoon = function (ms) {
    var me = this; clearTimeout(this.kickT);
    this.kickT = setTimeout(function () { if (me.auto && me.visible && !me.busy) me.play(me.next); }, ms);
  };
  P.newChat = function () {
    this.stop(); this.resetComposer(); this.status('online');
    var A = this.A;
    var cards = A.say.slice(0, 4).map(function (s, i) {
      return '<button class="sp-qc" data-say="' + i + '"><span class="sp-ico' + (s.card.tone ? ' ' + s.card.tone : '') + '">' + ic(s.ic) + '</span>' + esc(s.q) + '</button>';
    }).join('');
    this.$msgs.innerHTML = this.emptyHTML(cards); this.$quick.style.opacity = 0;
  };

  P.play = function (i, manual) {
    var me = this, A = this.A, s = A.say[i];
    if (!s) return;
    this.stop(); clearTimeout(this.kickT);
    this.busy = true; this.last = i; this.next = (i + 1) % A.say.length;
    this.show('chat');
    var id = this.el.id;
    if (id) Array.prototype.forEach.call(document.querySelectorAll('[data-for="' + id + '"]'), function (b) { b.classList.toggle('on', +b.getAttribute('data-say') === i); });
    var empty = this.$msgs.querySelector('.sp-empty');
    if (empty) empty.remove();
    this.$quick.style.opacity = 1;
    this.resetComposer(); this.status('online');
    var field = this.$field, send = this.$send, later = this.later.bind(this);

    var sendIt = function () {
      me.resetComposer();
      if (s.photo) me.add('<div class="sp-photo" aria-label="Photo of a worksheet"></div>');
      me.add('<div class="sp-b u">' + (s.voice ? '<span class="sp-voice">' + ic('mic') + 'Voice message · 0:04</span>' : '') + esc(s.u) + '<span class="tm">9:41</span></div>');
      me.status(s.photo ? 'reading the photo …' : 'thinking …');
      var dots;
      later(function () { dots = me.add('<div class="sp-dots"><i></i><i></i><i></i></div>'); }, 300);
      later(function () { if (dots) dots.remove(); me.status('writing …'); part(0); }, s.photo ? 2000 : 1500);
    };
    var part = function (k) {
      var words = s.b[k].split(' '), last = k === s.b.length - 1, n = 0;
      var b = me.add('<div class="sp-b s' + (last ? ' tail' : '') + '"><span class="tx"></span><span class="sp-cur"></span></div>'), tx = b.firstChild;
      (function word() {
        tx.textContent = words.slice(0, ++n).join(' ');
        if (n < words.length) return later(word, 45 + Math.random() * 70);
        var c = b.querySelector('.sp-cur'); if (c) c.remove();
        if (!last) return later(function () { part(k + 1); }, 520);
        b.insertAdjacentHTML('beforeend', '<span class="tm">9:41</span>');
        later(done, 380);
      })();
    };
    var done = function () {
      me.status('online');
      if (s.card) {
        var card = me.add(me.cardHTML(s.card));
        if (s.card.st === 'ask' && !manual) later(function () { var y = card.querySelector('[data-a="yes"]'); if (y) me.decide(y); }, 2200);
      }
      me.chip(s.chip);
      later(function () { me.busy = false; if (me.auto) me.kickSoon(0); }, manual ? 8000 : 5200);
      // ohne Autoplay ist das Handy sofort wieder frei
      if (!me.auto) later(function () { me.busy = false; }, 600);
    };

    if (s.voice) {
      field.className = 'sp-field typed';
      var bars = ''; for (var b = 0; b < 16; b++) bars += '<span style="animation-delay:' + (-Math.random()).toFixed(2) + 's;animation-duration:' + (0.55 + Math.random() * 0.5).toFixed(2) + 's"></span>';
      field.innerHTML = '<span class="sp-rec"><i></i><span class="rt">0:00</span><span class="sp-wave">' + bars + '</span></span>';
      send.className = 'sp-send go'; send.innerHTML = ic('up');
      me.status('listening …');
      var sec = 0;
      (function tick() { var rt = field.querySelector('.rt'); if (rt) rt.textContent = '0:0' + sec; if (sec++ < 4) later(tick, 620); else later(sendIt, 300); })();
    } else {
      var n = 0;
      later(function type() {
        field.className = 'sp-field typed';
        field.innerHTML = '<span>' + esc(s.u.slice(0, ++n)) + '<span class="sp-cur"></span></span>';
        if (n === 1) { send.className = 'sp-send go'; send.innerHTML = ic('up'); }
        if (n < s.u.length) return later(type, 24 + Math.random() * 38);
        later(sendIt, 420);
      }, 250);
    }
  };
  P.cardHTML = function (c) {
    var r = c.st === 'ask'
      ? '<button class="sp-chip fill" data-a="yes">' + esc(c.yes || 'Yes, do it') + '</button><button class="sp-chip" data-a="no">No</button>'
      : '<span class="sp-ok">' + ic('check') + esc(c.s || 'Done') + '</span><button class="sp-chip" data-a="' + (c.undo ? 'info' : 'undo') + '">' + esc(c.undo || 'Undo') + '</button>';
    return '<div class="sp-act"><span class="sp-ico' + (c.tone ? ' ' + c.tone : '') + '">' + ic(c.ic) + '</span><div><p class="sp-act-t">' + esc(c.t) + '</p><div class="sp-act-r">' + r + '</div></div></div>';
  };
  P.decide = function (btn) {
    var a = btn.getAttribute('data-a'), row = btn.parentNode;
    if (a === 'yes') { row.innerHTML = '<span class="sp-ok">' + ic('check') + 'Done</span><button class="sp-chip" data-a="undo">Undo</button>'; }
    else if (a === 'no') { row.innerHTML = '<span class="sp-ok gray">Declined</span>'; }
    else if (a === 'undo') { row.innerHTML = '<span class="sp-ok gray">Undone</span>'; this.toast('Undone. Nothing changed.'); }
    else if (a === 'info') { this.toast('Opens the details'); }
  };
  P.chip = function (c) {
    var id = this.el.getAttribute('data-chips'), box = id && document.getElementById(id);
    this.el.dispatchEvent(new CustomEvent('sp:action', { detail: c, bubbles: true }));
    if (!box || !c) return;
    var chips = box.querySelectorAll('.chip');
    if (!chips.length) return;
    var el = chips[this.ci++ % chips.length];
    el.innerHTML = '<span class="ci"><b>' + esc(c[0]) + '</b> ' + esc(c[1]) + '<small>' + esc(c[2]) + '</small></span>';
  };

  // ---------- Planer ----------
  P.renderPlanner = function () {
    var A = this.A, me = this, box = this.ui.querySelector('[data-v="planner"] .sp-scroll');
    var days = DAYS.map(function (d, i) {
      return '<button class="sp-day' + (i === me.day ? ' on' : '') + '" data-day="' + i + '">' + d + '<b>' + DATES[i] + '</b><i' + (A.plan[i].length ? '' : ' class="no"') + '></i></button>';
    }).join('');
    var seg = ['day', 'week', 'month'].map(function (m) { return '<button data-mode="' + m + '"' + (m === me.mode ? ' class="on"' : '') + '>' + m.charAt(0).toUpperCase() + m.slice(1) + '</button>'; }).join('');
    var body;
    if (this.mode === 'day') {
      var list = A.plan[this.day];
      body = list.length ? '<div class="sp-list">' + list.map(function (e, k) { return me.evHTML(e, me.day, k); }).join('') + '</div>'
        : '<div class="sp-free"><i class="sp-cloud"></i>Nothing planned.<br>Enjoy the free day.</div>';
    } else if (this.mode === 'week') {
      body = '<div class="sp-wk">' + A.plan.map(function (l, d) {
        if (!l.length) return '';
        return '<h5>' + DAYS[d].toUpperCase() + ' ' + DATES[d] + '</h5>' + l.map(function (e) {
          var col = { pink: 'var(--pink)', green: '#34C77B', amber: '#F5B451', violet: 'var(--violet)', gray: '#C7D2E2' }[e.c] || 'var(--blue)';
          return '<div class="ln" style="--c:' + col + '"><em>' + (e.t || '') + '</em><i></i>' + esc(e.n) + '</div>';
        }).join('');
      }).join('') + '</div>';
    } else {
      var cells = DAYS.map(function (d) { return '<span class="h">' + d.charAt(0) + '</span>'; }).join('') + '<span class="o">30</span>';
      for (var n = 1; n <= 31; n++) {
        var wk = n >= 7 && n <= 13 ? n - 7 : -1;
        var has = wk >= 0 ? A.plan[wk].length : [2, 3, 15, 17, 18, 22, 24, 28].indexOf(n) >= 0;
        cells += '<span class="' + (n === 10 ? 't ' : '') + (has ? 'd' : '') + '"' + (wk >= 0 ? ' data-day="' + wk + '"' : '') + '>' + n + '</span>';
      }
      cells += '<span class="o">1</span><span class="o">2</span><span class="o">3</span>';
      body = '<div class="sp-card0"><div class="sp-mo">' + cells + '</div></div>';
    }
    box.innerHTML =
      '<div class="sp-row" style="justify-content:space-between;margin-top:8px"><span class="sp-h1" style="margin:0">Planner</span><button class="sp-btn" data-act="plan">' + ic('sparkles') + esc(A.planBtn) + '</button></div>' +
      '<div class="sp-row" style="justify-content:space-between"><span class="sp-sub" style="margin:0">December 2026</span><div class="sp-seg">' + seg + '</div></div>' +
      (this.mode === 'day' ? '<div class="sp-days">' + days + '</div>' : '') + body;
  };
  P.evHTML = function (e, d, k) {
    return '<div class="sp-it"><div class="tt">' + (e.t || '') + (e.e ? '<small>' + e.e + '</small>' : '') + '</div>' +
      '<div class="sp-ev' + (e.c ? ' ' + e.c : '') + (e.x ? ' x' : '') + (e.done ? ' done' : '') + '" data-ev="' + d + ':' + k + '">' +
      (e.task ? '<button class="sp-chk" aria-label="Done">' + ic('check') + '</button>' : '') +
      '<div class="tx"><b>' + esc(e.n) + '</b><span>' + (e.ic ? ic(e.ic) : '') + esc(e.s || '') + '</span></div>' +
      (e.tag ? '<span class="sp-pill ' + (e.tagc || 'pink') + ' tag">' + esc(e.tag) + '</span>' : '') + '</div></div>';
  };

  // ---------- Inbox ----------
  P.renderInbox = function () {
    var A = this.A, me = this, box = this.ui.querySelector('[data-v="inbox"] .sp-scroll'), f = A.focus;
    var F = [['important', 'Important', 'star'], ['other', 'Other', 'inbox'], ['news', 'Newsletters', 'bell'], ['bin', 'Bin', 'trash']];
    var filters = F.map(function (x) { return '<button class="sp-f' + (x[0] === me.filter ? ' on' : '') + '" data-filter="' + x[0] + '">' + ic(x[2]) + x[1] + ' <b>' + A.mail[x[0]].length + '</b></button>'; }).join('');
    var rows = A.mail[this.filter].map(function (m) {
      return '<div class="sp-mail"><span class="sp-ini" style="background:' + m[2] + '">' + m[1] + '</span><div class="tx"><div class="top"><b>' + esc(m[0]) + '</b><em>' + m[5] + '</em></div><div class="sj">' + esc(m[3]) + '</div><div class="sn">' + esc(m[4]) + '</div>' +
        (m[6] ? '<span class="sp-pill ' + (m[7] || 'blue') + '">' + (m[7] === 'gray' ? ic('trash') : ic('check')) + esc(m[6]) + '</span>' : '') + '</div></div>';
    }).join('');
    var focus = this.focusDone || this.filter !== 'important' ? '' :
      '<div class="sp-cap pink">IMPORTANT FOR YOU</div><div class="sp-focus">' +
      '<div class="sp-row" style="align-items:flex-start"><span class="sp-ini" style="background:' + f.col + '">' + f.ini + '</span><div style="flex:1;min-width:0;display:grid;gap:2px"><b style="font-size:16px;font-weight:600">' + esc(f.sub) + '</b><span style="font-size:13px;color:var(--muted)">' + esc(f.from) + ' · ' + f.time + '</span></div></div>' +
      '<p style="font-size:14px;line-height:1.4;display:flex;gap:8px"><span style="color:var(--pinkText);font-size:15px;margin-top:2px">' + ic('sparkles') + '</span>' + esc(f.sum) + '</p>' +
      '<div class="sp-row">' + (this.focusAdded ? '<span class="sp-btn soft">' + ic('check') + 'Done</span>' : '<button class="sp-btn" data-act="focus-add">' + ic('cal') + esc(f.btn) + '</button>') + '<button class="sp-btn soft" data-act="focus-done">Got it</button></div></div>';
    box.innerHTML = '<span class="sp-h1">Inbox</span>' + focus + '<div class="sp-filters">' + filters + '</div><div class="sp-list">' + rows + '</div>';
  };

  // ---------- Heute ----------
  P.renderToday = function () {
    var A = this.A, me = this, box = this.ui.querySelector('[data-v="today"] .sp-scroll');
    var due = A.due.map(function (d, i) {
      var done = me.dueDone && me.dueDone[i];
      return '<div class="sp-due' + (done ? ' done' : '') + '"><span class="sp-ico' + (d[1] ? ' ' + (d[1] === 'amber' ? 'pink' : d[1]) : '') + '">' + ic(d[0]) + '</span><div class="tx">' + esc(d[2]) + (d[3] ? '<span>' + esc(d[3]) + '</span>' : '') + '</div><button class="sp-pill ' + (done ? 'green' : '') + '" data-due="' + i + '">' + (done ? ic('check') + 'done' : 'open') + '</button></div>';
    }).join('');
    var mid;
    if (this.key === 'students') {
      mid = '<div class="sp-card0"><div class="sp-row" style="justify-content:space-between;margin-bottom:10px"><span class="sp-cap">TODAY AT SCHOOL</span><span style="font-size:13px;color:var(--muted)">Thu, 10 Dec</span></div><div class="sp-lessons">' +
        A.lessons.map(function (l) { return '<div class="sp-les' + (l[4] ? ' x' : '') + '" style="--c:' + l[2] + '"><small>' + l[0] + '</small>' + esc(l[1]) + (l[3] ? '<span class="sp-pill ' + (l[4] ? 'pink' : 'blue') + '">' + esc(l[3]) + '</span>' : '') + '</div>'; }).join('') + '</div></div>';
    } else {
      mid = '<div class="sp-card0"><div class="sp-wx">' + ic('sun') + '<b>4°</b><span>Clear until noon, rain from 17:00. Take an umbrella.</span></div></div>';
    }
    var news = this.key === 'students' ? '' : '<div class="sp-card0"><span class="sp-cap">HEADLINES</span>' + A.news.map(function (n) { return '<div class="sp-news" style="margin-top:6px">' + esc(n[0]) + '<span>' + esc(n[1]) + '</span></div>'; }).join('') + '</div>';
    box.innerHTML =
      '<div class="sp-row" style="justify-content:space-between;margin-top:8px"><span class="sp-h1" style="margin:0">Today</span><button class="sp-hb" data-act="search" aria-label="Search">' + ic('search') + '</button></div>' +
      '<div class="sp-hello"><small>Thursday, 10 December</small><h4>' + esc(A.hello) + '</h4><button class="sp-btn" data-act="tell">' + ic('chat') + 'Tell Stella something</button></div>' +
      mid +
      '<div class="sp-card0"><div class="sp-row" style="justify-content:space-between;margin-bottom:2px"><span class="sp-cap">' + (this.key === 'students' ? 'DUE TOMORROW' : 'DUE TODAY') + '</span><button style="color:var(--blue);font-size:14px;font-weight:600" data-go="planner">Planner</button></div>' + due + '</div>' + news;
  };

  // ---------- Ziele (Stella) ----------
  P.renderGoals = function () {
    var g = this.goals || (this.goals = { run: 2, read: 72 });
    var box = this.ui.querySelector('[data-v="goals"] .sp-scroll');
    box.innerHTML =
      '<div class="sp-row" style="justify-content:space-between;align-items:flex-end;margin-top:8px"><div style="display:grid;gap:8px"><span class="sp-h1" style="margin:0">Goals</span><span class="sp-sub" style="margin:0">Small steps that count. No pressure.</span></div><button class="sp-btn" data-act="newgoal">' + ic('plus') + 'New goal</button></div>' +
      '<div class="sp-card0 sp-goal"><div class="tp"><b>Running</b><span>3× a week · check-in Sun 18:00</span></div><div class="nm"><b>' + g.run + '×</b>of 3× this week' + (g.run >= 3 ? ' · <span style="color:var(--green);font-weight:600">goal reached</span>' : '') + '</div><div class="sp-bar"><i style="width:' + Math.min(100, g.run / 3 * 100) + '%"></i></div>' +
      '<div class="bt"><button class="sp-btn" data-goal="run">' + ic('plus') + 'Done once</button><button class="sp-btn soft" data-act="log">Log more</button></div></div>' +
      '<div class="sp-card0 sp-goal"><div class="tp"><b>Reading</b><span>100 pages a week</span></div><div class="nm"><b>' + g.read + ' pages</b>of 100 this week</div><div class="sp-bar"><i style="width:' + Math.min(100, g.read) + '%"></i></div>' +
      '<div class="bt"><button class="sp-btn" data-goal="read">' + ic('plus') + 'Log 10 pages</button></div></div>' +
      '<div class="sp-card0 sp-goal"><div class="tp"><b>Spending</b><span>Eating out · €120 a month</span></div><div class="nm"><b>€84</b>of €120 in December</div><div class="sp-bar"><i style="width:70%;background:linear-gradient(90deg,#FFB7D3,#FF7EB3)"></i></div></div>';
  };

  // ---------- Lernen (Students) ----------
  P.renderLearn = function () {
    var A = this.A, me = this, box = this.ui.querySelector('[data-v="learn"] .sp-scroll');
    var fc;
    if (this.fc == null) {
      fc = '<div class="sp-row" style="justify-content:space-between"><div style="display:grid;gap:2px"><b style="font-size:17px;font-weight:600">Spanish</b><span style="font-size:13px;color:var(--muted)">' + A.cards.length + ' cards due today</span></div><button class="sp-btn" data-act="fc-start">Start</button></div>';
    } else if (this.fc >= this.deck.length) {
      fc = '<div class="sp-free" style="padding:18px 0">' + ic('check') + '<b style="color:var(--text)">All done for today.</b>Cards you missed come back sooner.<button class="sp-btn soft" data-act="fc-start" style="margin-top:6px">Again</button></div>';
    } else {
      var c = this.deck[this.fc];
      fc = '<div class="sp-row" style="justify-content:space-between;margin-bottom:10px"><span class="sp-cap">SPANISH</span><span style="font-size:13px;color:var(--muted)">' + (this.fc + 1) + ' of ' + this.deck.length + '</span></div>' +
        '<div class="sp-fc' + (this.flip ? ' flip' : '') + '" data-act="fc-flip"><div class="sp-fc-in"><div class="sp-fc-f"><b>' + esc(c[0]) + '</b><small>Tap to turn over</small></div><div class="sp-fc-b"><b>' + esc(c[1]) + '</b><small>' + esc(c[0]) + '</small></div></div></div>' +
        '<div class="sp-fc-bt" style="margin-top:12px;' + (this.flip ? '' : 'visibility:hidden') + '"><button class="sp-btn no" data-act="fc-no">Didn’t know</button><button class="sp-btn" data-act="fc-yes">Knew it</button></div>';
    }
    box.innerHTML =
      '<span class="sp-h1">Learn</span>' +
      '<div class="sp-card0 sp-exam"><span class="sp-ring" style="--p:25">1/4</span><div style="flex:1;min-width:0;display:grid;gap:2px"><b style="font-size:16px;font-weight:600">Chemistry test</b><span style="font-size:13px;color:var(--muted)">Fri · in 1 day · redox, periodic table</span></div><span class="sp-pill pink">' + ic('sparkles') + 'Plan</span></div>' +
      '<div class="sp-card0">' + fc + '</div>' +
      '<div class="sp-card0"><div class="sp-row"><span class="sp-ico violet">' + ic('photo') + '</span><div style="flex:1;min-width:0;display:grid;gap:2px"><b style="font-size:15px;font-weight:600">Biology notes · 3 pages</b><span style="font-size:13px;color:var(--muted)">Summary ready · 12 key terms</span></div></div>' +
      '<div class="sp-row" style="margin-top:12px"><button class="sp-btn soft" data-act="mkcards">' + ic('cards') + 'Make flashcards</button></div></div>';
  };

  // ---------- Klicks ----------
  P.click = function (e) {
    var t = e.target.closest('button, [data-act], [data-day]');
    if (!t || !this.ui.contains(t)) return;
    var me = this, a = t.getAttribute('data-act');
    if (t.hasAttribute('data-tab')) {
      var tab = t.getAttribute('data-tab');
      if (tab !== 'chat') this.auto = false;
      this.show(tab); return;
    }
    if (t.hasAttribute('data-say')) { this.play(+t.getAttribute('data-say'), true); return; }
    if (t.hasAttribute('data-a')) { this.decide(t); return; }
    if (t.hasAttribute('data-go')) { this.show(t.getAttribute('data-go')); return; }
    if (t.hasAttribute('data-day')) { this.day = +t.getAttribute('data-day'); this.mode = 'day'; this.renderPlanner(); return; }
    if (t.hasAttribute('data-mode')) { this.mode = t.getAttribute('data-mode'); this.renderPlanner(); return; }
    if (t.hasAttribute('data-filter')) { this.filter = t.getAttribute('data-filter'); this.renderInbox(); return; }
    if (t.hasAttribute('data-due')) { var i = +t.getAttribute('data-due'); this.dueDone = this.dueDone || {}; this.dueDone[i] = !this.dueDone[i]; this.renderToday(); return; }
    if (t.hasAttribute('data-goal')) {
      var g = t.getAttribute('data-goal');
      if (g === 'run') { this.goals.run = this.goals.run >= 3 ? 0 : this.goals.run + 1; if (this.goals.run === 3) this.toast('3 of 3 this week. Goal reached!'); }
      else { this.goals.read = this.goals.read >= 100 ? 62 : this.goals.read + 10; }
      this.renderGoals(); return;
    }
    if (t.classList.contains('sp-chk')) {
      var k = t.parentNode.getAttribute('data-ev').split(':'), ev = this.A.plan[+k[0]][+k[1]];
      ev.done = !ev.done; t.parentNode.classList.toggle('done', !!ev.done);
      if (ev.done) this.toast('Done. Nice!');
      return;
    }
    switch (a) {
      case 'new': this.auto = false; this.newChat(); break;
      case 'history': this.toast('All your chats are saved'); break;
      case 'cam': this.toast(this.key === 'students' ? 'Snap a worksheet or the board' : 'Send a photo of a letter or a receipt'); break;
      case 'mic': if (!this.busy) this.play(this.A.say.findIndex(function (s) { return s.voice; }) >= 0 ? this.A.say.findIndex(function (s) { return s.voice; }) : 0, true); break;
      case 'tell': this.show('chat'); if (!this.busy) this.play(this.next, true); break;
      case 'search': this.toast('Search everything with one field'); break;
      case 'plan':
        if (this.planned) { this.toast('Your week is already planned'); break; }
        this.planned = true;
        this.A.planAdd.forEach(function (x) { me.A.plan[x[0]].push(x[1]); });
        this.day = this.A.planAdd[0][0]; this.mode = 'day'; this.renderPlanner(); this.toast(this.A.planToast); break;
      case 'focus-add': this.focusAdded = true; this.renderInbox(); this.toast(this.A.focus.toast); break;
      case 'focus-done': this.focusDone = true; this.renderInbox(); this.toast('Marked as done'); break;
      case 'newgoal': this.show('chat'); this.toast('Tell Stella your goal in a sentence'); break;
      case 'log': this.toast('Log minutes, pages or anything you count'); break;
      case 'mkcards': this.toast('12 new cards from your notes'); break;
      case 'fc-start': this.deck = this.A.cards.slice(); this.fc = 0; this.flip = false; this.renderLearn(); break;
      case 'fc-flip':
        this.flip = !this.flip; t.classList.toggle('flip', this.flip);
        var bt = t.parentNode.querySelector('.sp-fc-bt'); if (bt) bt.style.visibility = this.flip ? '' : 'hidden';
        break;
      case 'fc-yes': this.fc++; this.flip = false; this.renderLearn(); break;
      case 'fc-no': this.deck.push(this.deck[this.fc]); this.fc++; this.flip = false; this.renderLearn(); this.toast('This card comes back sooner'); break;
    }
  };

  var all = [];
  Array.prototype.forEach.call(document.querySelectorAll('.phone.live'), function (el) { el._sp = new Phone(el); all.push(el._sp); });
  // Knöpfe außerhalb des Handys
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-say][data-for]');
    if (!b) return;
    var el = document.getElementById(b.getAttribute('data-for'));
    if (el && el._sp) el._sp.play(+b.getAttribute('data-say'), true);
  });
  window.StellaPhone = { all: all };
})();

(function () {
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  // Features: beim Scrollen zeigt das Live-Handy (phone.js) den passenden Bereich der App
  var items = $$('.show-item'), sticky = document.querySelector('.show-sticky .phone.live');
  if (items.length && 'IntersectionObserver' in window) {
    var active = -1;
    var setActive = function (i) {
      if (i === active) return;
      active = i;
      items.forEach(function (el, k) { el.classList.toggle('on', k === i); });
      var p = sticky && sticky._sp, it = items[i];
      if (!p || getComputedStyle(sticky.closest('.show-sticky')).display === 'none') return;
      p.show(it.getAttribute('data-tab') || 'chat');
      var play = it.getAttribute('data-play');
      if (play != null && p.last !== +play) p.play(+play, true);
    };
    var so = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) setActive(items.indexOf(e.target)); });
    }, { rootMargin: '-45% 0px -45% 0px' });
    items.forEach(function (el) { so.observe(el); });
    items[0].classList.add('on');
  } else { items.forEach(function (el) { el.classList.add('on'); }); }
})();

// Film: stumme Vorschau im Bild, mit Ton von vorn auf Knopfdruck, eigene Leiste. Ohne JS bleibt der normale Player.
(function () {
  var frame = document.getElementById('film-frame'), v = document.getElementById('film-video');
  if (!frame || !v) return;
  var mq = function (q) { return window.matchMedia && matchMedia(q).matches; };
  var reduce = false; // Film läuft wie alles andere auch bei „Bewegung reduzieren“ (Windows: Animationseffekte aus)
  var save = !!(navigator.connection && navigator.connection.saveData);
  var auto = !reduce && !save && 'IntersectionObserver' in window;
  var q = function (s) { return frame.querySelector(s); };
  var bar = q('.film-bar'), seek = q('.film-seek'), fill = q('.film-fill'), now = q('.film-now'), dur = q('.film-dur');
  var bToggle = q('[data-act="toggle"]'), bMute = q('[data-act="mute"]');
  var state, visible = false, userPaused = false, hideT = 0, raf = 0, dragging = false, lastPointer = 'mouse', uiAtDown = false;

  v.removeAttribute('controls'); v.controls = false;
  v.setAttribute('tabindex', '0');
  frame.classList.add('js');
  Array.prototype.forEach.call(frame.querySelectorAll('[hidden]'), function (el) { el.hidden = false; });

  var D = function () { return isFinite(v.duration) && v.duration > 0 ? v.duration : 29.6; };
  var fmt = function (s) { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); };
  var setState = function (s) { state = s; frame.setAttribute('data-state', s); };
  var paint = function () {
    var d = D(), t = Math.min(v.currentTime || 0, d);
    fill.style.transform = 'scaleX(' + (t / d) + ')';
    now.textContent = fmt(t); dur.textContent = fmt(d);
    seek.setAttribute('aria-valuemax', String(Math.floor(d)));
    seek.setAttribute('aria-valuenow', String(Math.floor(t)));
    seek.setAttribute('aria-valuetext', fmt(t) + ' of ' + fmt(d));
  };
  var tick = function () { paint(); raf = v.paused ? 0 : requestAnimationFrame(tick); };
  var sync = function () {
    var playing = !v.paused && !v.ended;
    frame.classList.toggle('playing', playing);
    frame.classList.toggle('sound', !v.muted);
    bToggle.setAttribute('aria-label', playing ? 'Pause' : 'Play');
    bMute.setAttribute('aria-label', v.muted ? 'Turn sound on' : 'Turn sound off');
    if (playing && !raf) raf = requestAnimationFrame(tick);
    if (!playing) { paint(); show(); }
  };

  // Leiste ein- und ausblenden
  var show = function () {
    frame.classList.add('ui'); clearTimeout(hideT);
    hideT = setTimeout(function () { if (!v.paused && !dragging) frame.classList.remove('ui'); }, 2500);
  };
  var hide = function () { clearTimeout(hideT); if (!v.paused && !dragging) frame.classList.remove('ui'); };

  var play = function () {
    var p = v.play();
    if (p && p.catch) p.catch(function () {
      // z. B. Stromsparmodus auf iOS: kein Autoplay, dann Vorschaubild mit Play-Knopf
      if (state === 'preview') { setState('idle'); frame.classList.remove('ui'); }
      sync();
    });
  };
  var startWithSound = function () {
    userPaused = false; v.loop = false; v.muted = false;
    try { v.currentTime = 0; } catch (e) {}
    setState('sound'); play(); sync(); hide();
  };
  var toggle = function () {
    if (state === 'idle' || state === 'ended') return startWithSound();
    if (v.paused) { userPaused = false; play(); } else { userPaused = true; v.pause(); }
  };

  frame.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    var a = b.getAttribute('data-act');
    if (a === 'start') { startWithSound(); bToggle.focus({ preventScroll: true }); } // der Knopf blendet aus, der Fokus bleibt in der Leiste
    else if (a === 'toggle') toggle();
    else if (a === 'mute') {
      v.muted = !v.muted;
      if (!v.muted && state === 'preview') { v.loop = false; setState('sound'); }
    }
    show();
  });
  // Zustand der Leiste beim Antippen merken: Das Tippen fokussiert das Video, und focusin blendet die Leiste schon vor dem Klick ein
  v.addEventListener('pointerdown', function (e) { lastPointer = e.pointerType || 'mouse'; uiAtDown = frame.classList.contains('ui'); });
  v.addEventListener('click', function () {
    // Auf Touch-Geräten holt das erste Tippen nur die Leiste
    if (lastPointer === 'touch' && !uiAtDown && state !== 'idle') return show();
    toggle(); show();
  });
  frame.addEventListener('pointermove', function (e) { if (e.pointerType !== 'touch') show(); });
  frame.addEventListener('pointerleave', function (e) { if (e.pointerType !== 'touch') hide(); });
  frame.addEventListener('focusin', show);
  frame.addEventListener('keydown', function (e) {
    if ((e.key === ' ' || e.key === 'Spacebar') && (e.target === v || e.target === seek)) { e.preventDefault(); toggle(); show(); }
  });

  // Fortschrittsbalken: klicken, ziehen, Pfeiltasten
  var seekTo = function (t) { var d = D(); try { v.currentTime = Math.max(0, Math.min(d - 0.05, t)); } catch (e) {} paint(); };
  var fromX = function (x) { var r = seek.getBoundingClientRect(); return (x - r.left) / r.width * D(); };
  seek.addEventListener('pointerdown', function (e) {
    if (e.button) return;
    dragging = true; seek.classList.add('drag');
    try { seek.setPointerCapture(e.pointerId); } catch (er) {}
    seekTo(fromX(e.clientX)); show();
  });
  seek.addEventListener('pointermove', function (e) { if (dragging) { seekTo(fromX(e.clientX)); show(); } });
  var end = function () { if (!dragging) return; dragging = false; seek.classList.remove('drag'); if (state === 'ended') { setState('sound'); } show(); };
  seek.addEventListener('pointerup', end); seek.addEventListener('pointercancel', end);
  seek.addEventListener('keydown', function (e) {
    var k = e.key, t = v.currentTime || 0;
    if (k === 'ArrowRight' || k === 'ArrowUp') t += 5; else if (k === 'ArrowLeft' || k === 'ArrowDown') t -= 5;
    else if (k === 'Home') t = 0; else if (k === 'End') t = D(); else return;
    e.preventDefault(); if (state === 'ended') setState('sound'); seekTo(t); show();
  });

  ['play', 'pause', 'volumechange', 'loadedmetadata', 'durationchange'].forEach(function (n) { v.addEventListener(n, sync); });
  v.addEventListener('seeked', paint);
  v.addEventListener('ended', function () { if (!v.loop) { setState('ended'); sync(); } });

  // Vorschau: läuft stumm, solange der Rahmen zu mindestens 50 % sichtbar ist
  if (auto) {
    setState('preview');
    new IntersectionObserver(function (es) {
      var e = es[es.length - 1]; visible = e.isIntersecting && e.intersectionRatio >= 0.5;
      if (visible) { if (state === 'preview' && !userPaused && v.paused) play(); }
      else if (!v.paused) v.pause();
    }, { threshold: [0, 0.5] }).observe(frame);
  } else {
    setState('idle');
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) {
      if (!es[es.length - 1].isIntersecting && !v.paused) v.pause();
    }).observe(frame);
  }
  sync(); frame.classList.remove('ui');

  // Beim Hineinscrollen wächst der Rahmen von .94 auf 1 (nur transform)
  if (!reduce) {
    var pending = false;
    var grow = function () {
      pending = false;
      var r = frame.getBoundingClientRect(), vh = window.innerHeight || 800;
      if (r.bottom < 0) return; // oberhalb: bleibt, wie er ist
      var t = Math.max(0, Math.min(1, (vh - r.top) / (vh * 0.65))); // unterhalb: .94
      t = 1 - Math.pow(1 - t, 3);
      frame.style.transform = 'scale(' + (0.94 + 0.06 * t).toFixed(4) + ')';
    };
    var req = function () { if (!pending) { pending = true; requestAnimationFrame(grow); } };
    addEventListener('scroll', req, { passive: true }); addEventListener('resize', req); req();
  }
})();
