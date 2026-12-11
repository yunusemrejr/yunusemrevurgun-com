/* Scene bands: a server-rendered poster first, the live ink scene only when it is wanted.

   Markup contract (the figure is sized by page CSS):

     <figure class="scene" data-scene="house" data-variant="golden" aria-hidden="true">
       <picture>
         <source media="(max-width: 700px)" srcset="/assets/scenes/posters/house-golden-tall.webp">
         <img class="scene-poster" src="/assets/scenes/posters/house-golden-wide.webp" alt="" width="1600" height="900" loading="lazy" decoding="async">
       </picture>
     </figure>
     <script src="/assets/js/scenes-boot.js" defer></script>

   data-scene is required (a family in scenes.js); data-variant is optional (the family's default).
   A figure is enhanced only when it comes within 200 px of the viewport, WebGL opens, and reduced motion is off.
   The module is imported from this script's own URL (../scenes/scenes.js), so a base path works. The canvas is laid
   over the poster as .scene-canvas; is-live is added after its first frame, and the styles injected below fade it in.
   On failure the poster stays and one console.warn is logged. Drag-to-look comes from scenes.js. */
(function () {
  'use strict';

  var thisScript = document.currentScript || document.querySelector('script[src*="scenes-boot.js"]');
  var SCENES_URL = thisScript && thisScript.src
    ? new URL('../scenes/scenes.js' + new URL(thisScript.src).search, thisScript.src).href
    : new URL('/assets/scenes/scenes.js', document.baseURI).href;

  var STYLE_ID = 'scene-boot-style';
  var CSS = [
    ':where(figure[data-scene]){position:relative}',
    ':where(figure[data-scene]) :where(canvas){position:absolute;inset:0;width:100%;height:100%;display:block;opacity:0;transition:opacity .9s ease}',
    ':where(figure[data-scene].is-live) :where(canvas){opacity:1}'
  ].join('');

  var warned = false;
  function warn(err) {
    if (warned) return;
    warned = true;
    console.warn('[scenes] live scene failed; the poster stays.', err && err.message ? err.message : err);
  }

  function motionAllowed() {
    return !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function webglAvailable() {
    try {
      if (!window.WebGLRenderingContext) return false;
      var c = document.createElement('canvas');
      var gl = c.getContext('webgl2') || c.getContext('webgl');
      if (!gl) return false;
      var ext = gl.getExtension('WEBGL_lose_context');
      if (ext) ext.loseContext();
      return true;
    } catch (e) { return false; }
  }

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }

  var figures = [].slice.call(document.querySelectorAll('figure[data-scene]'));
  if (!figures.length || !motionAllowed() || !webglAvailable()) return;

  injectStyle();

  var modulePromise = null;
  function loadModule() {
    if (!modulePromise) modulePromise = import(SCENES_URL);
    return modulePromise;
  }

  var records = [];
  var drawFrame = 0;

  function finishDrawing(rec) {
    if (!rec.near || !rec.dressed || rec.dead || !rec.ctrl || rec.draw >= 1) return;
    var band = rec.el.getBoundingClientRect();
    if (band.top >= 0 || band.height <= 0) return;
    var next = 0.62 + 0.38 * Math.min(1, -band.top / (0.4 * band.height));
    if (next > rec.draw) {
      rec.draw = next;
      rec.ctrl.setDraw(next);
    }
  }

  function queueDrawing() {
    if (drawFrame || document.hidden || !motionAllowed()) return;
    drawFrame = requestAnimationFrame(function () {
      drawFrame = 0;
      records.forEach(finishDrawing);
    });
  }

  function dress(rec, canvas) {
    canvas.classList.add('scene-canvas');
    canvas.setAttribute('aria-hidden', 'true');
    if (rec.dressed) return;
    // Present the same drawing stage as the poster before applying any scroll already accrued.
    var ctrl = rec.ctrl;
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        if (rec.dead || rec.ctrl !== ctrl || !document.documentElement.contains(rec.el)) return;
        rec.el.classList.add('is-live');
        rec.dressed = true;
        if (rec.near && !document.hidden) ctrl.start();
        if (rec.draw > 0.62) ctrl.setDraw(rec.draw);
        queueDrawing();
      });
    });
  }

  function ensure(rec) {
    if (rec.dead || rec.ctrl || rec.loading) return;
    rec.loading = true;
    loadModule().then(function (mod) {
      rec.loading = false;
      if (rec.dead || rec.ctrl || !document.documentElement.contains(rec.el)) return;

      var ctrl;
      try {
        ctrl = mod.mount(rec.el, {
          scene: rec.el.dataset.scene,
          variant: rec.el.dataset.variant || undefined,
          quality: 'auto'
        });
        rec.ctrl = ctrl;
      } catch (err) {
        rec.dead = true;
        warn(err);
        return;
      }

      function attach() {
        var canvas = rec.el.querySelector('canvas');
        if (!canvas) return false;
        dress(rec, canvas);
        return true;
      }
      if (!attach()) {
        var mo = new MutationObserver(function () {
          if (attach()) mo.disconnect();
        });
        mo.observe(rec.el, { childList: true });
        rec.observer = mo;
      }

      ctrl.ready.then(function (r) {
        if (!r || !r.fallback) return;
        rec.dead = true;
        rec.el.classList.remove('is-live');
        if (rec.observer) { rec.observer.disconnect(); rec.observer = null; }
        try { ctrl.dispose(); } catch (e) {}
        rec.ctrl = null;
      }, function () {
        rec.dead = true;
        rec.el.classList.remove('is-live');
      });
    }, function (err) {
      rec.loading = false;
      rec.dead = true;
      warn(err);
    });
  }

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      var rec = entry.target._sceneBoot;
      if (!rec) return;
      rec.near = entry.isIntersecting;
      if (entry.isIntersecting) {
        if (rec.ctrl) rec.ctrl.start();
        else ensure(rec);
        queueDrawing();
      } else if (rec.ctrl) {
        rec.ctrl.stop();
      }
    });
  }, { rootMargin: '200px 0px', threshold: 0 });

  figures.forEach(function (el) {
    var rec = { el: el, ctrl: null, near: false, dead: false, loading: false, dressed: false, observer: null, draw: 0.62 };
    el._sceneBoot = rec;
    records.push(rec);
    io.observe(el);
  });

  window.addEventListener('scroll', queueDrawing, { passive: true });
  window.addEventListener('resize', queueDrawing);

  document.addEventListener('visibilitychange', function () {
    records.forEach(function (rec) {
      if (!rec.ctrl) return;
      if (document.hidden) rec.ctrl.stop();
      else if (rec.near) rec.ctrl.start();
    });
  });

  function disposeAll() {
    io.disconnect();
    records.forEach(function (rec) {
      if (rec.observer) { rec.observer.disconnect(); rec.observer = null; }
      if (rec.ctrl) { try { rec.ctrl.dispose(); } catch (e) {} rec.ctrl = null; }
    });
  }
  window.addEventListener('pagehide', disposeAll);

  window.addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    records.forEach(function (rec) {
      rec.dead = false;
      rec.dressed = false;
      rec.loading = false;
      rec.el.classList.remove('is-live');
      if (rec.near) ensure(rec);
    });
  });
})();
