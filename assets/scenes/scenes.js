/* Scenes for this site, drawn with three.js and loaded lazily by the pages.
   Three families: lookout (the timber studio above a sea of cloud, defined in ink.js), and study and bosphorus,
   which are modules in families/ that register themselves into ink.js on first mount. Each has dawn, day and night
   style variants; the pages show a poster until the live canvas is ready.

   export function mount(el, {scene:'lookout'|'study'|'bosphorus', variant, quality:'auto'|'low'|'high'})
     -> { start(), stop(), dispose(), ready, stats(), view(), setDraw(value) }
   export function manager()

   Nothing here runs until start() is called. Only the most visible scene on a page animates.
   A live canvas can be dragged to look around (lookRig below); posters and reduced motion stay still.
   Every canvas texture is drawn at load; nothing is downloaded besides the posters the page shows. */
import * as THREE from './three.module.min.js';

/* families drawn by ink.js (its FAMILIES registry has the variants); add a name here when a family is added there */
const INK = ['lookout'];

/* =========================================================================
   Quality, renderer and lifecycle
   ========================================================================= */
function webglSupport() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) { return false; }
}
function decideQuality(el, requested) {
  if (requested === 'low' || requested === 'high') return requested;
  const n = navigator, conn = n.connection || {};
  const save = !!conn.saveData;
  const mem = n.deviceMemory || 8;
  const cores = n.hardwareConcurrency || 8;
  const dpr = window.devicePixelRatio || 1;
  const coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches;
  const smallScreen = Math.min(screen.width || 1280, screen.height || 800) <= 560;
  const slowNet = /^(slow-2g|2g|3g)$/.test(conn.effectiveType || '');
  if (save || slowNet || mem <= 4 || cores <= 4 || (coarse && smallScreen)) return 'low';
  return 'high';
}
function reducedMotion() {
  return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
}

/* ---------- drag to look ----------
   A pointer drag on a live canvas turns the camera around its look-at point (yaw 18 degrees, pitch 6), damped, and eases
   it back to the composed view after the pointer lets go. Mouse and pen drag at once; on touch the canvas takes
   touch-action: pan-y, so the browser keeps vertical swipes for scrolling and this code claims a gesture only once it
   is mostly horizontal. A family may give world.pivot = [x, y, z]; otherwise the pivot is where the view axis meets
   the plane z = 0. Posters and reduced motion never get a rig. */
const LOOK_YAW = 18 * Math.PI / 180, LOOK_PITCH = 6 * Math.PI / 180, LOOK_HOLD = 0.4;
const _up = new THREE.Vector3(0, 1, 0), _off = new THREE.Vector3(), _ax = new THREE.Vector3(), _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _fw = new THREE.Vector3();
function lookRig(ctrl, canvas, camera, world, wake) {
  const base = new THREE.Vector3(), pivot = new THREE.Vector3();
  let yaw = 0, pitch = 0, ty = 0, tp = 0, hold = 0, drag = null, wasMoved = false, applied = false;
  const ok = () => !ctrl.poster && !ctrl._reduced && !ctrl._disposed;
  function rebase() {
    camera.updateMatrixWorld();
    base.copy(camera.position);
    if (world.pivot) pivot.set(...world.pivot);
    else {
      camera.getWorldDirection(_fw);
      const t = _fw.z < -1e-3 ? -base.z / _fw.z : 40;
      pivot.copy(base).addScaledVector(_fw, t > 1 ? t : 40);
    }
    applied = false;
    apply();
  }
  function apply() {
    if (yaw === 0 && pitch === 0) {
      if (applied) { camera.position.copy(base); camera.lookAt(pivot); camera.updateMatrixWorld(); applied = false; }
      return;
    }
    _off.copy(base).sub(pivot);
    _qa.setFromAxisAngle(_up, yaw); _off.applyQuaternion(_qa);
    _ax.crossVectors(_up, _off).normalize();
    _qb.setFromAxisAngle(_ax, pitch); _off.applyQuaternion(_qb);
    camera.position.copy(pivot).add(_off);
    camera.lookAt(pivot); camera.updateMatrixWorld();
    applied = true;
  }
  function step(dt) {
    if (!drag) {
      if (hold > 0) hold -= dt; else { ty = 0; tp = 0; }
    }
    const k = 1 - Math.exp(-dt * (drag ? 12 : hold > 0 ? 6 : 3.4));
    yaw += (ty - yaw) * k; pitch += (tp - pitch) * k;
    if (!drag && ty === 0 && tp === 0 && Math.abs(yaw) < 2e-4 && Math.abs(pitch) < 2e-4) { yaw = 0; pitch = 0; }
    apply();
  }
  const idle = () => !drag && yaw === 0 && pitch === 0;
  const clampY = (v) => Math.max(-LOOK_YAW, Math.min(LOOK_YAW, v));
  const clampP = (v) => Math.max(-LOOK_PITCH, Math.min(LOOK_PITCH, v));
  const noSelect = (e) => e.preventDefault();
  function claim(e) {
    drag.claimed = true;
    try { canvas.setPointerCapture(e.pointerId); } catch (x) {}
    canvas.style.cursor = 'grabbing';
    document.addEventListener('selectstart', noSelect);
    wake();
  }
  function down(e) {
    if (!ok() || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, y0: yaw, p0: pitch, touch: e.pointerType !== 'mouse', claimed: false };
    wasMoved = false;
    if (!drag.touch) { e.preventDefault(); claim(e); }
  }
  function move(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.claimed) {
      if (Math.abs(dx) > 8 && Math.abs(dx) > 1.6 * Math.abs(dy)) { drag.x = e.clientX; drag.y = e.clientY; claim(e); }
      return;
    }
    const r = canvas.getBoundingClientRect();
    ty = clampY(drag.y0 - dx / (Math.max(160, r.width) * 0.3) * LOOK_YAW);
    tp = clampP(drag.p0 + dy / (Math.max(120, r.height) * 0.3) * LOOK_PITCH);
    if (Math.abs(dx) + Math.abs(dy) > 4) wasMoved = true;
    if (e.cancelable) e.preventDefault();
    wake();
  }
  function up(e) {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    const was = drag.claimed;
    drag = null; hold = LOOK_HOLD;
    canvas.style.cursor = '';
    document.removeEventListener('selectstart', noSelect);
    try { canvas.releasePointerCapture(e.pointerId); } catch (x) {}
    if (was) { setTimeout(() => { wasMoved = false; }, 0); wake(); }
  }
  const swallow = (e) => { if (wasMoved) { e.preventDefault(); e.stopPropagation(); } };
  canvas.style.touchAction = 'pan-y';
  canvas.style.userSelect = 'none'; canvas.style.webkitUserSelect = 'none'; canvas.style.webkitTouchCallout = 'none';
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('dragstart', noSelect);
  canvas.addEventListener('click', swallow, true);
  return {
    rebase, step, idle,
    get dragging() { return !!(drag && drag.claimed); },
    view: () => ({ yaw: yaw * 180 / Math.PI, pitch: pitch * 180 / Math.PI, dragging: !!(drag && drag.claimed) }),
    reset() { drag = null; yaw = pitch = ty = tp = 0; apply(); },
    dispose() { document.removeEventListener('selectstart', noSelect); }
  };
}

/* One manager per page: only the most visible started scene animates. */
let MANAGER = null;
export function manager() {
  if (MANAGER) return MANAGER;
  const entries = new Set();
  let active = null;
  let io = null;
  const ratios = new Map();
  function pick() {
    if (document.hidden) return null;
    let best = null, bestR = 0.02;
    entries.forEach((c) => {
      if (!c._wanted || c._reduced) return;
      const r = ratios.get(c) ?? 0;
      if (r > bestR) { bestR = r; best = c; }
    });
    return best;
  }
  function evaluate() {
    const next = pick();
    if (next === active) {
      if (active && !active._animating && next._wanted && !next._reduced) active._activate();
      return;
    }
    if (active) active._deactivate();
    active = next;
    if (active) active._activate();
  }
  MANAGER = {
    entries,
    add(c) {
      entries.add(c);
      if ('IntersectionObserver' in window) {
        if (!io) {
          io = new IntersectionObserver((list) => {
            list.forEach((e) => { const c = [...entries].find((x) => x.el === e.target); if (c) ratios.set(c, e.isIntersecting ? e.intersectionRatio : 0); });
            evaluate();
          }, { threshold: [0, 0.15, 0.35, 0.55, 0.75, 1] });
          document.addEventListener('visibilitychange', evaluate);
        }
        io.observe(c.el);
        const r = c.el.getBoundingClientRect();
        ratios.set(c, r.bottom > 0 && r.top < innerHeight ? 0.6 : 0);
      } else {
        ratios.set(c, 1);
      }
      evaluate();
    },
    remove(c) {
      entries.delete(c); ratios.delete(c);
      if (io) io.unobserve(c.el);
      if (active === c) active = null;
      evaluate();
    },
    evaluate,
    get active() { return active; }
  };
  return MANAGER;
}

/* poster:true is used by the poster renderer: it keeps the drawing buffer at the requested size.
   An ink family returns a controller at once and starts the real one when ink.js has arrived. */
/* families written as their own modules (./families/<name>.js); each calls ink.register() */
const MODULES = ['study', 'bosphorus', 'station'];
/* the page imports this file as scenes.js?v=<build>; ink.js and the families get the same query so a deploy is never
   served half old from a cache, and a family reads the kit from globalThis.YE_INK instead of importing ink.js itself */
const VER = new URL(import.meta.url).search;
function loadInk(scene) {
  return import('./ink.js' + VER).then((ink) => {
    globalThis.YE_INK = ink;
    return MODULES.includes(scene) && !ink.FAMILIES[scene]
      ? import('./families/' + scene + '.js' + VER).then(() => ink) : ink;
  });
}

export function mount(el, opts = {}) {
  if (!INK.includes(opts.scene) && !MODULES.includes(opts.scene)) {
    const ready = Promise.resolve({ fallback: 'unknown' }), noop = () => {};
    return { el, sceneName: opts.scene, ready, start: noop, stop: noop, dispose: noop, setDraw: noop, stats: () => ({ quality: 'auto', variant: opts.variant, frames: 0, median: 0, ratio: 0, size: [0, 0] }), view: () => null };
  }
  let real = null, wanted = false, gone = false, done, pendingDraw;
  const ready = new Promise((res) => { done = res; });
  const ctrl = {
    el, sceneName: opts.scene, ready,
    start() { wanted = true; if (real) real.start(); },
    stop() { wanted = false; if (real) real.stop(); },
    setDraw(value) { if (real) real.setDraw(value); else if (Number.isFinite(value)) pendingDraw = value; },
    dispose() { gone = true; if (real) real.dispose(); done({ fallback: 'webgl' }); },
    stats: () => (real ? real.stats() : { quality: 'auto', variant: opts.variant, frames: 0, median: 0, ratio: 0, size: [0, 0] }),
    view: () => (real && real.view ? real.view() : null)
  };
  loadInk(opts.scene).then((ink) => {
    if (gone) return;
    real = mountScene(el, opts, ink);
    if (pendingDraw !== undefined) real.setDraw(pendingDraw);
    Object.defineProperty(ctrl, '_real', { value: real });
    real.ready.then(done);
    if (wanted) real.start();
  }, () => done({ fallback: 'load' }));
  return ctrl;
}

// Reproduce the poster's cover crop without drawing pixels outside the band.
function posterSheet(el, cw, ch) {
  const img = el.querySelector('img.scene-poster');
  if (!img || getComputedStyle(img).objectFit !== 'cover') return null;
  const source = [...el.querySelectorAll('picture source[media]')].find((s) => matchMedia(s.media).matches) || img;
  const width = Number(source.getAttribute('width')), height = Number(source.getAttribute('height'));
  if (!(width > 0 && height > 0)) return null;
  const scale = Math.max(cw / width, ch / height);
  const w = cw / scale, h = ch / scale;
  const [px, py] = getComputedStyle(img).objectPosition.split(' ');
  const fraction = (v) => v?.endsWith('%') ? parseFloat(v) / 100 : .5;
  return { width, height, w, h, x: (width - w) * fraction(px), y: (height - h) * fraction(py) };
}

function mountScene(el, { scene = 'lookout', variant, quality = 'auto', poster = false } = {}, ink) {
  let resolveReady;
  const ready = new Promise((res) => { resolveReady = res; });
  let settled = false;
  const settle = (v) => { if (!settled) { settled = true; resolveReady(v); } };

  const F = ink.FAMILIES[scene], v = F.variants[variant] ? variant : F.default;
  const q = decideQuality(el, quality);
  const ctrl = {
    el, sceneName: scene, variant: v, quality: q, poster,
    ready,
    _wanted: false, _reduced: reducedMotion(), _animating: false, _disposed: false,
    _frames: 0, _deltas: [], _raf: 0, _last: 0, _guardDone: false,
    _metrics: { frames: 0, median: 0 }
  };
  const noop = () => {};
  ctrl.setDraw = noop;
  ctrl.stats = () => ({ quality: q, variant: v, frames: ctrl._frames, median: ctrl._metrics.median, ratio: ctrl._ratio || 0, size: ctrl._size || [0, 0] });

  if (!webglSupport()) {
    settle({ fallback: 'webgl' });
    ctrl.start = noop; ctrl.stop = noop; ctrl.dispose = noop;
    return ctrl;
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: q === 'low' ? 'low-power' : 'high-performance', stencil: false });
  } catch (e) {
    settle({ fallback: 'webgl' });
    ctrl.start = noop; ctrl.stop = noop; ctrl.dispose = noop;
    return ctrl;
  }
  const canvas = renderer.domElement;
  canvas.style.cssText = 'display:block;width:100%;height:100%;';
  canvas.setAttribute('aria-hidden', 'true');
  if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
  el.appendChild(canvas);

  const world = ink.build(scene, v, q, renderer, { poster });
  renderer.setClearColor(world.clear, 1); renderer.toneMapping = THREE.NoToneMapping;
  const { scene: sc, camera } = world;
  const draw = () => world.render(sheet);

  let w = 0, h = 0, ratio = 1, sheet = null;
  const crop = new THREE.Matrix4();
  function measure() {
    const r = el.getBoundingClientRect();
    const cw = Math.max(1, Math.round(r.width || el.clientWidth || 800));
    const ch = Math.max(1, Math.round(r.height || el.clientHeight || 500));
    const dpr = window.devicePixelRatio || 1;
    const maxW = poster ? 1600 : Math.min(1600, cw);
    const maxH = poster ? 1600 : Math.min(1000, ch);
    const phone = !poster && window.matchMedia && matchMedia('(pointer: coarse), (max-width: 600px)').matches;
    ratio = Math.max(0.35, Math.min(dpr, q === 'low' ? (phone ? 0.75 : 1) : (phone ? 1 : 1.5), maxW / cw, maxH / ch));
    if (cw !== w || ch !== h || ratio !== renderer.getPixelRatio()) {
      w = cw; h = ch;
      renderer.setPixelRatio(ratio);
      renderer.setSize(cw, ch, false);
      sheet = !poster && posterSheet(el, cw, ch);
      world.resize(sheet ? sheet.width / sheet.height : cw / ch);
      if (sheet) {
        const { width, height, w, h, x, y } = sheet;
        crop.set(width / w, 0, 0, (width - w - 2 * x) / w,
          0, height / h, 0, (2 * y + h - height) / h, 0, 0, 1, 0, 0, 0, 0, 1);
        camera.projectionMatrix.premultiply(crop);
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      }
      if (look) look.rebase();
    }
    ctrl._ratio = ratio; ctrl._size = [cw, ch];
  }
  let look = null, lookRaf = 0, lookLast = 0;
  measure();
  if (!poster) world.update(0.016);
  draw();
  if (!poster) {
    look = lookRig(ctrl, canvas, camera, world, wake);
    look.rebase();
    ctrl.view = () => look.view();
  }
  ctrl.setDraw = (value) => {
    if (ctrl._disposed || !world.setDraw(value) || ctrl._animating) return;
    if (poster) draw();
    else wake();
  };
  /* a drag on a band that is not animating (resting, or second on the page) draws its own frames until the view is home */
  function wake() {
    if (ctrl._animating || lookRaf || ctrl._disposed) return;
    lookLast = performance.now();
    lookRaf = requestAnimationFrame(lookTick);
  }
  function lookTick(now) {
    lookRaf = 0;
    if (ctrl._animating || ctrl._disposed || document.hidden || !look) return;
    const dt = Math.min(0.05, Math.max(0.0001, (now - lookLast) / 1000));
    lookLast = now;
    look.step(dt); world.update(dt); draw();
    if (!look.idle()) lookRaf = requestAnimationFrame(lookTick);
  }

  function frameGuard(ms) {
    if (ctrl._guardDone) return;
    if (ctrl._frames <= 3) return;
    ctrl._deltas.push(ms);
    if (ctrl._deltas.length >= 45) {
      const sorted = ctrl._deltas.slice().sort((a, b) => a - b);
      const med = sorted[(sorted.length / 2) | 0];
      ctrl._metrics.median = med;
      ctrl._metrics.frames = ctrl._frames;
      ctrl._guardDone = true;
      if (med > 22 && !ctrl.poster) {
        settle({ fallback: 'slow', median: med });
        ctrl.dispose();
      } else {
        settle({ ok: true, quality: q, median: med });
      }
    }
  }

  function tick(now) {
    if (!ctrl._animating) return;
    ctrl._raf = requestAnimationFrame(tick);
    const gap = now - ctrl._last;
    const dt = Math.min(0.05, Math.max(0.0001, gap / 1000));
    ctrl._last = now;
    ctrl._frames++;
    ctrl._metrics.frames = ctrl._frames;
    if (look) look.step(dt);
    world.update(dt);
    draw();
    frameGuard(gap);
  }

  ctrl._activate = () => {
    if (ctrl._animating || ctrl._disposed || ctrl._reduced) return;
    ctrl._animating = true;
    ctrl._last = performance.now();
    ctrl._raf = requestAnimationFrame(tick);
  };
  ctrl._deactivate = () => {
    ctrl._animating = false;
    if (ctrl._raf) cancelAnimationFrame(ctrl._raf);
    ctrl._raf = 0;
    if (!settled) settle({ ok: true, quality: q, partial: true });
  };

  ctrl.start = () => {
    if (ctrl._disposed || ctrl._wanted) return;
    ctrl._wanted = true;
    if (ctrl._reduced) {
      world.update(0.016);
      draw();
      ctrl._frames = 1;
      ctrl._metrics.frames = 1;
      settle({ ok: true, quality: q, still: true });
      return;
    }
    manager().add(ctrl);
  };
  ctrl.stop = () => {
    if (!ctrl._wanted) return;
    ctrl._wanted = false;
    manager().remove(ctrl);
    ctrl._deactivate();
  };
  ctrl.dispose = () => {
    if (ctrl._disposed) return;
    ctrl.stop();
    ctrl._disposed = true;
    if (lookRaf) cancelAnimationFrame(lookRaf);
    ctrl._ro?.disconnect();
    ctrl._motionOff?.();
    if (look) look.dispose();
    try { world.dispose && world.dispose(); } catch (e) {}
    sc.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      const m = o.material;
      const list = Array.isArray(m) ? m : m ? [m] : [];
      list.forEach((mm) => {
        for (const k in mm) { const val = mm[k]; if (val && val.isTexture) val.dispose(); }
        mm.dispose && mm.dispose();
      });
    });
    renderer.dispose();
    try { renderer.forceContextLoss(); } catch (e) {}
    if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
    if (!settled) settle({ fallback: 'webgl' });
  };

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    ctrl.stop();
    ctrl.dispose();
    settle({ fallback: 'webgl' });
  }, false);

  if ('ResizeObserver' in window) {
    let lastW = w, lastH = h;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      if (Math.abs(r.width - lastW) < 2 && Math.abs(r.height - lastH) < 2) return;
      lastW = r.width; lastH = r.height;
      measure();
      world.update(0.016);
      draw();
    });
    ro.observe(el);
    ctrl._ro = ro;
  }

  if (window.matchMedia) {
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    const onMotion = () => {
      const red = reducedMotion();
      if (red === ctrl._reduced) return;
      ctrl._reduced = red;
      canvas.style.pointerEvents = red ? 'none' : '';
      if (red) {
        if (look) look.reset();
        ctrl._deactivate();
        manager().evaluate();
        world.update(0.016);
        draw();
        if (!settled) settle({ ok: true, quality: q, still: true });
      } else if (ctrl._wanted && !ctrl._disposed) {
        manager().add(ctrl);
      }
    };
    mq.addEventListener ? mq.addEventListener('change', onMotion) : mq.addListener(onMotion);
    ctrl._motionOff = () => { mq.removeEventListener ? mq.removeEventListener('change', onMotion) : mq.removeListener(onMotion); };
  }

  return ctrl;
}
