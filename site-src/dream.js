// Portal zur Traumwelt: lädt das Modul erst beim Klick (Pfad setzt scripts/build-site.py aus site/public/assets/dream/manifest.json).
(function () {
  var sec = document.getElementById('dream');
  if (!sec) return;
  var src = '__DREAM_JS__';
  // nur Desktop mit WebGL2 und feinem Zeiger (Maus)
  var ok = false;
  try { ok = !!document.createElement('canvas').getContext('webgl2') && matchMedia('(pointer: fine)').matches && Math.min(screen.width, screen.height) >= 600; } catch (e) { ok = false; }
  if (/[?&]dream=force/.test(location.search)) ok = true; // für Tests ohne Maus/GPU
  if (!ok || src.indexOf('__') === 0) { sec.classList.add('no-dream'); return; }
  var busy = false;
  var enter = function () {
    if (busy) return;
    busy = true;
    sec.classList.add('loading');
    document.documentElement.classList.add('dream-on');
    import(src).then(function (m) {
      return m.enter({
        district: sec.getAttribute('data-district') === 'school' ? 'school' : 'park',
        onExit: function (reason) {
          busy = false;
          sec.classList.remove('loading');
          document.documentElement.classList.remove('dream-on');
          var plans = document.getElementById('plans') || document.querySelector('.cta-band');
          if (reason === 'get-stella' && plans) plans.scrollIntoView({ behavior: 'instant', block: 'start' });
          else sec.scrollIntoView({ behavior: 'instant', block: 'center' });
        }
      });
    }).catch(function (e) {
      console.error(e);
      busy = false;
      sec.classList.remove('loading');
      document.documentElement.classList.remove('dream-on');
    });
  };
  Array.prototype.forEach.call(sec.querySelectorAll('[data-dream-enter]'), function (b) { b.addEventListener('click', enter); });
  // Direktlink evolsior.com/stella#dream öffnet nur die Sektion, nicht die Welt (Ton braucht einen Klick)
})();
