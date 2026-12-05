/* Release spotlight: flame, sparks, 30-second preview, banner, pop-up and the live store links. */
(function () {
  'use strict';
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var visible = [];
  var frame = 0;
  var last = 0;
  var audioContext = null;
  var playing = null;

  function store(key, value) {
    try {
      if (value === undefined) return Number(localStorage.getItem(key)) || 0;
      localStorage.setItem(key, String(value));
    } catch (e) { /* private mode: nothing is remembered */ }
    return 0;
  }

  // Smooth value noise, so the flame wanders like a real one and never strobes.
  function noise(t, seed) {
    function at(n) { var s = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453; return s - Math.floor(s); }
    var i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f);
    return at(i) * (1 - u) + at(i + 1) * u;
  }

  function loudness(card) {
    if (!card.analyser) return 0;
    card.analyser.getByteTimeDomainData(card.samples);
    var sum = 0;
    for (var i = 0; i < card.samples.length; i++) { var v = (card.samples[i] - 128) / 128; sum += v * v; }
    return Math.sqrt(sum / card.samples.length);
  }

  function flameAt(card, now) {
    var t = now / 1000;
    var idle = 0.74 + noise(t * 1.3, 1) * 0.2 + noise(t * 2.9, 2) * 0.08;
    if (playing === card && card.analyser) {
      card.level += (loudness(card) - card.level) * 0.22;
      return 0.5 + Math.min(0.58, card.level * 2.1);
    }
    var age = (now - card.born) / 1000;
    if (age < 0.25) return 0.1;                                          // dark
    if (age < 0.55) return 0.1 + (age - 0.25) / 0.3 * 1.05;               // the match strikes
    if (age < 1.5) return 1.15 + (idle - 1.15) * ((age - 0.55) / 0.95);  // and settles
    return idle;
  }

  function sparks(card, step) {
    var canvas = card.canvas;
    if (!canvas) return;
    var w = canvas.clientWidth, h = canvas.clientHeight;
    var ratio = Math.min(1.5, window.devicePixelRatio || 1);
    if (!w || !h) return;
    if (canvas.width !== Math.round(w * ratio)) { canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); }
    var ctx = canvas.getContext('2d');
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    card.sparks.forEach(function (s) {
      s.life += step / s.span;
      if (s.life >= 1) born(s);
      var x = s.x + Math.sin(s.life * 7 + s.phase) * 0.012 + s.drift * s.life;
      var y = s.y - s.rise * s.life;
      var glow = Math.sin(Math.PI * s.life) * card.flame;
      ctx.fillStyle = 'rgba(255,' + (176 + s.warm) + ',110,' + (glow * 0.8).toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(x * w, y * h, s.size * (Math.max(w, 300) / 560), 0, 6.2832);
      ctx.fill();
    });
  }

  function born(s) {
    s.x = 0.5 + (Math.random() - 0.5) * 0.05;
    s.y = 0.42 + Math.random() * 0.27;
    s.rise = 0.1 + Math.random() * 0.24;
    s.drift = (Math.random() - 0.5) * 0.2;
    s.size = 0.7 + Math.random() * 1.3;
    s.span = 3 + Math.random() * 4;
    s.warm = Math.floor(Math.random() * 56);
    s.phase = Math.random() * 6.28;
    s.life = 0;
  }

  function loop(now) {
    frame = visible.length && !document.hidden ? requestAnimationFrame(loop) : 0;
    if (now - last < 33) return;
    var step = Math.min(0.1, (now - last) / 1000);
    last = now;
    visible.forEach(function (card) {
      if (!card.born) card.born = now;
      card.flame = flameAt(card, now);
      card.el.style.setProperty('--rl-f', card.flame.toFixed(3));
      sparks(card, step);
    });
  }

  function wake() { if (!frame && visible.length && !document.hidden && !calm) frame = requestAnimationFrame(loop); }

  function stop() { if (playing) playing.audio.pause(); }

  function preview(card, button) {
    var label = button.querySelector('.rl-play-text');
    function show(on) {
      button.setAttribute('aria-pressed', on ? 'true' : 'false');
      button.setAttribute('aria-label', on ? button.dataset.pauseLabel : button.dataset.playLabel);
      label.textContent = on ? button.dataset.pause : button.dataset.play;
    }
    function fail() { show(false); label.textContent = button.dataset.fail; button.setAttribute('aria-label', button.dataset.fail); }
    button.addEventListener('click', function () {
      if (card.audio && !card.audio.paused) { card.audio.pause(); return; }
      stop();
      if (!card.audio) {
        card.audio = new Audio(button.dataset.src);
        card.audio.addEventListener('play', function () { playing = card; show(true); wake(); });
        card.audio.addEventListener('pause', function () { if (playing === card) playing = null; show(false); });
        card.audio.addEventListener('ended', function () { card.audio.currentTime = 0; button.style.setProperty('--rl-p', '0'); });
        card.audio.addEventListener('timeupdate', function () {
          if (card.audio.duration) button.style.setProperty('--rl-p', (card.audio.currentTime / card.audio.duration).toFixed(4));
        });
        card.audio.addEventListener('error', fail);
        // The analyser lets the song's own loudness drive the light; the preview plays without it too.
        var Context = window.AudioContext || window.webkitAudioContext;
        if (Context && !calm) {
          try {
            audioContext = audioContext || new Context();
            var source = audioContext.createMediaElementSource(card.audio);
            card.analyser = audioContext.createAnalyser();
            card.analyser.fftSize = 512;
            card.samples = new Uint8Array(card.analyser.fftSize);
            source.connect(card.analyser);
            card.analyser.connect(audioContext.destination);
          } catch (e) { card.analyser = null; }
        }
      }
      if (audioContext && audioContext.state === 'suspended') audioContext.resume();
      var started = card.audio.play();
      if (started) started.catch(function (e) { if (e && e.name !== 'AbortError') fail(); });
    });
  }

  // Pages can be cached, so ask once for the links the checker has confirmed since.
  var statusRequests = {};
  function refreshStores(el) {
    var url = el.dataset.rlStatus;
    if (!url || !window.fetch) return;
    statusRequests[url] = statusRequests[url] || fetch(url, { credentials: 'omit' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    statusRequests[url].then(function (data) {
      // Only a whole answer about this very release may add or remove links.
      if (!data || data.slug !== el.dataset.rlSlug || !data.stores || typeof data.stores !== 'object') return;
      var links = data.stores;
      el.querySelectorAll('.rl-stores li[data-store]').forEach(function (item) {
        var link = links[item.dataset.store];
        var anchor = item.querySelector('a');
        if (typeof link === 'string' && link.indexOf('https://') === 0) { anchor.href = link; item.hidden = false; }
        else { anchor.removeAttribute('href'); item.hidden = true; }
      });
    });
  }

  var cards = [];
  var observer = !calm && 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      var card = cards.filter(function (c) { return c.el === entry.target; })[0];
      var i = visible.indexOf(card);
      if (entry.isIntersecting && i < 0) visible.push(card);
      if (!entry.isIntersecting && i >= 0) visible.splice(i, 1);
    });
    wake();
  }, { threshold: 0.15 }) : null;

  function setUp(el) {
    var card = { el: el, born: 0, flame: 0.9, level: 0, audio: null, analyser: null, canvas: null, sparks: [] };
    if (!calm && el.hasAttribute('data-rl-embers')) {
      card.canvas = el.querySelector('.rl-sparks');
      for (var i = 0; i < 34; i++) { var s = {}; born(s); s.life = Math.random(); card.sparks.push(s); }
    }
    cards.push(card);
    var button = el.querySelector('[data-rl-play]');
    if (button) preview(card, button);
    refreshStores(el);
    if (observer) observer.observe(el);
  }

  function init() {
    document.querySelectorAll('[data-rl]').forEach(setUp);
    document.addEventListener('visibilitychange', wake);

    var day = 86400000;
    document.querySelectorAll('[data-rl-strip]').forEach(function (strip) {
      var key = 'rl:' + strip.dataset.key + ':strip';
      if (Date.now() - store(key) < 3 * day) { strip.hidden = true; return; }
      strip.querySelector('[data-rl-hide]').addEventListener('click', function () { store(key, Date.now()); strip.hidden = true; });
    });

    var dialog = document.querySelector('[data-rl-dialog]');
    var canOpen = dialog && typeof dialog.showModal === 'function';
    function open() {
      if (!canOpen || dialog.open) return;
      cards.forEach(function (c) { if (dialog.contains(c.el)) c.born = 0; });
      dialog.showModal();
      dialog.focus({ preventScroll: true });
      document.documentElement.classList.add('rl-locked');
    }
    document.querySelectorAll('[data-rl-open]').forEach(function (button) {
      if (canOpen) button.addEventListener('click', open);
      else button.hidden = true;
    });
    if (!canOpen) return;
    dialog.querySelector('[data-rl-close]').addEventListener('click', function () { dialog.close(); });
    dialog.addEventListener('click', function (e) { if (e.target === dialog) dialog.close(); });
    dialog.addEventListener('close', function () {
      document.documentElement.classList.remove('rl-locked');
      stop();
    });
    if (!dialog.hasAttribute('data-rl-auto')) return;
    var seen = 'rl:' + dialog.dataset.key + ':popup';
    if (Date.now() - store(seen) < day) return;
    setTimeout(function () {
      var busy = document.querySelector('dialog[open]') || (document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName));
      if (busy || document.hidden || (playing && !playing.audio.paused)) return;
      open();
      store(seen, Date.now());
    }, 1400);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
