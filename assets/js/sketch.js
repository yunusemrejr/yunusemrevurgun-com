/* Sketchbook runtime (dev/SKETCHBOOK.md).
   1. Rough outlines: buttons, cards and panels get a hand-drawn double-stroke rectangle (svg.sk-line) that draws itself
      when it comes into view; cards also get a hatched shadow. Built lazily, redrawn on resize with the same seed.
   2. Scroll drawing: [data-sk-draw] figures are drawn stroke by stroke as they cross the viewport (or once over ~1.4 s
      with data-sk-draw="time"). A stroke never un-draws.
   3. Writing: headings are written left to right when they come into view.
   4. The splash: the page's one dab of watercolour, behind the first word of [data-splash] (else the first h1).
   5. The current nav item is circled in pencil.
   Reduced motion shows everything finished. The admin panel draws at once (a tool, not a reading page).
   The release promo (.rl) is never touched. */
(() => {
  'use strict';
  const d = document, root = d.documentElement;
  if (!('IntersectionObserver' in window) || !d.body) return;
  const NS = 'http://www.w3.org/2000/svg';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const admin = d.body.classList.contains('admin-container') || d.body.classList.contains('admin-login-body');
  const still = reduce || admin;
  const SKIP = '.rl, .rl *, [data-sk="none"], [data-sk="none"] *';

  const BOX = [
    '.ui-btn', '.ui-btn-primary', '.ui-btn-secondary', '.ui-per-apply', '.ui-filter-pill', '.ui-case-link',
    '.ui-masthead-links a', '.ui-pagination a', '.ui-tag', '.ui-tech-tag', '.ui-glass-panel', '.ui-mobile-close',
    '.admin-btn', '.admin-alert', '[data-sk="box"]'
  ].join(',');
  const CARD = [
    '.ui-feed-card', '.ui-more-card', '.ui-project-card', '.ui-record-section',
    '.admin-card', '.admin-login-card', '[data-sk="hatch"]'
  ].join(',');

  /* ---------- small seeded noise ---------- */
  function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { let s = (seed >>> 0) || 1; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
  const f = (n) => Math.round(n * 10) / 10;
  let uid = 0;

  /* one hand-drawn stroke from a to b: a slight bow, loose ends that overshoot a little */
  function line(r, x1, y1, x2, y2, k) {
    const len = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / len, uy = (y2 - y1) / len, nx = -uy, ny = ux;
    const j = Math.min(2.2, 0.5 + len * 0.012) * k, over = Math.min(5, 1 + len * 0.025);
    const a = r() * over, b = r() * over;
    const sx = x1 - ux * a + (r() - 0.5) * j, sy = y1 - uy * a + (r() - 0.5) * j;
    const ex = x2 + ux * b + (r() - 0.5) * j, ey = y2 + uy * b + (r() - 0.5) * j;
    const bow = (r() - 0.5) * Math.min(3.2, len * 0.014) * k * 2, t = 0.35 + r() * 0.3;
    return 'M' + f(sx) + ' ' + f(sy) + 'Q' + f(sx + (ex - sx) * t + nx * bow) + ' ' + f(sy + (ey - sy) * t + ny * bow) + ' ' + f(ex) + ' ' + f(ey);
  }
  function rectLines(r, w, h, k) {
    return [line(r, 1, 1, w - 1, 1, k), line(r, w - 1, 1, w - 1, h - 1, k), line(r, w - 1, h - 1, 1, h - 1, k), line(r, 1, h - 1, 1, 1, k)];
  }
  /* a loose pencil loop: a bit more than one turn, never closing neatly */
  function loop(r, w, h) {
    const cx = w / 2, cy = h / 2, rx = w / 2 + 8, ry = h / 2 + 5, a0 = -2.6 + r() * 0.5, turns = 1.1 + r() * 0.1, n = 30;
    let p = '';
    for (let s = 0; s <= n; s++) {
      const t = s / n, a = a0 + t * turns * Math.PI * 2, wob = 1 + (r() - 0.5) * 0.05 + (t - 0.5) * 0.06;
      p += (s ? 'L' : 'M') + f(cx + Math.cos(a) * rx * wob) + ' ' + f(cy + Math.sin(a) * ry * wob);
    }
    return p;
  }
  function hatch(w, h) {
    let p = '';
    const o = 6;
    for (let x = 7; x <= w + o - 2; x += 5) p += 'M' + f(x) + ' ' + f(h + o) + 'L' + f(x + o - 1) + ' ' + f(h + 1);
    for (let y = 7; y <= h - 2; y += 5) p += 'M' + f(w + 1) + ' ' + f(y + o - 1) + 'L' + f(w + o) + ' ' + f(y);
    return p;
  }
  function svg(w, h, cls) {
    const s = d.createElementNS(NS, 'svg');
    s.setAttribute('class', cls); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
    s.setAttribute('width', w); s.setAttribute('height', h); s.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    return s;
  }
  function path(dAttr, cls, delay) {
    const p = d.createElementNS(NS, 'path');
    p.setAttribute('d', dAttr); p.setAttribute('pathLength', '1');
    if (cls) p.setAttribute('class', cls);
    if (delay) p.style.transitionDelay = delay + 'ms';
    return p;
  }

  /* ---------- 1. rough outlines ---------- */
  const outlined = new WeakMap();
  function outline(el, kind) {
    const w = el.offsetWidth, h = el.offsetHeight;
    if (w < 8 || h < 8) return;
    const rec = outlined.get(el);
    if (rec && Math.abs(rec.w - w) < 2 && Math.abs(rec.h - h) < 2) return;
    const seed = rec ? rec.seed : hash((el.textContent || '').slice(0, 40) + (++uid));
    const r = rng(seed), k = w > 260 ? 1.25 : 1;
    const s = svg(w, h, 'sk-line' + (kind === 'hatch' ? ' sk-line--card' : ''));
    rectLines(r, w, h, k).forEach((p, i) => s.appendChild(path(p, 'sk-s1', i * 110)));
    rectLines(r, w, h, k * 1.4).forEach((p, i) => s.appendChild(path(p, 'sk-s2', 380 + i * 90)));
    if (kind === 'hatch') s.appendChild(path(hatch(w, h), 'sk-hatch'));
    if (rec && rec.svg) rec.svg.replaceWith(s); else el.appendChild(s);
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    el.classList.add('sk-on');
    outlined.set(el, { w, h, seed, svg: s, kind, drawn: rec ? rec.drawn : false });
  }
  const ro = 'ResizeObserver' in window ? new ResizeObserver((list) => {
    requestAnimationFrame(() => list.forEach((e) => { const rec = outlined.get(e.target); if (rec) outline(e.target, rec.kind); }));
  }) : null;
  const showIO = new IntersectionObserver((list) => list.forEach((e) => {
    if (!e.isIntersecting) return;
    const rec = outlined.get(e.target);
    if (rec) rec.drawn = true;
    e.target.classList.add('sk-drawn');
    showIO.unobserve(e.target);
  }), { threshold: 0.15 });
  const buildIO = new IntersectionObserver((list) => list.forEach((e) => {
    if (!e.isIntersecting) return;
    const el = e.target;
    buildIO.unobserve(el);
    outline(el, el.matches(CARD) ? 'hatch' : 'box');
    if (!outlined.get(el)) return;
    if (ro) ro.observe(el);
    if (still) { outlined.get(el).drawn = true; el.classList.add('sk-drawn'); } else showIO.observe(el);
  }), { rootMargin: '240px 0px' });
  function scanOutlines(scope) {
    scope.querySelectorAll(BOX + ',' + CARD).forEach((el) => {
      if (el.dataset.skSeen || el.matches(SKIP)) return;
      el.dataset.skSeen = '1';
      buildIO.observe(el);
    });
  }

  /* ---------- 2. scroll drawing ---------- */
  const SHAPES = 'path, line, polyline, polygon, circle, ellipse, rect';
  const figures = new Map();
  function paint(fig, p) {
    if (p <= fig.p && fig.p > 0) return;
    fig.p = p;
    const reach = p * fig.total;
    fig.list.forEach((it) => { if (it.len > 0) it.s.style.strokeDashoffset = f(Math.max(0, it.len - Math.max(0, reach - it.at))); });
    fig.el.style.setProperty('--sk-fill', Math.max(0, Math.min(1, (p - 0.8) / 0.2)).toFixed(3));
    if (p >= 1) fig.el.classList.add('sk-done');
  }
  function prepFigure(el) {
    let total = 0;
    const list = [];
    el.querySelectorAll(SHAPES).forEach((s) => {
      if (s.closest('defs, clipPath, mask, pattern, symbol') || !s.getTotalLength) return;
      const st = getComputedStyle(s);
      if (!st.stroke || st.stroke === 'none' || st.display === 'none') return;
      let len = 0;
      try { len = s.getTotalLength(); } catch (e) { len = 0; }
      if (!(len > 0)) return;
      s.style.strokeDasharray = f(len) + ' ' + f(len + 2);
      s.style.strokeDashoffset = f(len);
      list.push({ s, len, at: total });
      total += len;
    });
    const fig = { el, list, total: Math.max(1, total), p: 0, time: el.getAttribute('data-sk-draw') === 'time' };
    el.classList.add('sk-figure');
    figures.set(el, fig);
    if (still) paint(fig, 1);
    return fig;
  }
  const live = new Set();
  const figIO = new IntersectionObserver((list) => list.forEach((e) => {
    const fig = figures.get(e.target);
    if (!fig) return;
    if (e.isIntersecting) {
      if (fig.time) { if (!fig.started) { fig.started = true; timed(fig); } } else live.add(fig);
    } else live.delete(fig);
    tick();
  }));
  function timed(fig) {
    const t0 = performance.now(), dur = 1400;
    const step = (now) => { const t = Math.min(1, (now - t0) / dur); paint(fig, 1 - Math.pow(1 - t, 2.2)); if (t < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  let ticking = false;
  function tick() {
    if (ticking || !live.size) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const vh = innerHeight;
      live.forEach((fig) => {
        const r = fig.el.getBoundingClientRect();
        paint(fig, Math.max(0, Math.min(1, (vh * 0.9 - r.top) / (vh * 0.45 + r.height / 2))));
        if (fig.p >= 1) { live.delete(fig); figIO.unobserve(fig.el); }
      });
    });
  }
  function scanFigures(scope) {
    scope.querySelectorAll('[data-sk-draw]').forEach((el) => {
      if (figures.has(el) || el.closest('.rl')) return;
      prepFigure(el);
      if (!still) figIO.observe(el);
    });
  }
  addEventListener('scroll', tick, { passive: true });
  addEventListener('resize', tick, { passive: true });

  /* ---------- 3. writing ---------- */
  const WRITE = 'main h1, main h2, .ui-section-title, [data-sk-write]';
  const writeIO = new IntersectionObserver((list) => list.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('is-written');
    writeIO.unobserve(e.target);
    const sp = e.target.querySelector(':scope > .sk-splash');
    if (sp) setTimeout(() => sp.classList.add('is-wet'), 560);
  }), { threshold: 0.3 });
  function scanWriting(scope) {
    if (still) return;
    scope.querySelectorAll(WRITE).forEach((el) => {
      /* headings in dialogs and modals appear on demand, not on scroll: they are left as written */
      if (el.classList.contains('sk-write') || el.closest('.rl, [data-sk="none"], dialog, [role="dialog"], .modal')) return;
      /* the ink goes in an inner span: a fully clipped target reads as zero-sized to IntersectionObserver */
      const ink = d.createElement('span');
      ink.className = 'sk-ink';
      [...el.childNodes].forEach((n) => { if (!(n.classList && n.classList.contains('sk-splash'))) ink.appendChild(n); });
      el.appendChild(ink);
      ink.addEventListener('transitionend', () => el.classList.add('is-inked'), { once: true });
      el.classList.add('sk-write');
      writeIO.observe(el);
    });
  }

  /* ---------- 4. the splash ---------- */
  function firstWord(el) {
    const walk = d.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (/\S/.test(n.nodeValue) && !n.parentElement.closest('.ui-sr-only, .sk-splash') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP)
    });
    const n = walk.nextNode();
    if (!n) return null;
    const m = /\S+/.exec(n.nodeValue), range = d.createRange();
    range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length);
    return range;
  }
  function blob(r, w, h) {
    const n = 13, pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, k = 0.8 + r() * 0.3 + (i % 4 === 0 ? 0.1 : 0);
      pts.push([w / 2 + Math.cos(a) * (w / 2) * k, h / 2 + Math.sin(a) * (h / 2) * k]);
    }
    let p = 'M' + f((pts[0][0] + pts[n - 1][0]) / 2) + ' ' + f((pts[0][1] + pts[n - 1][1]) / 2);
    for (let i = 0; i < n; i++) {
      const c = pts[i], nx = pts[(i + 1) % n];
      p += 'Q' + f(c[0]) + ' ' + f(c[1]) + ' ' + f((c[0] + nx[0]) / 2) + ' ' + f((c[1] + nx[1]) / 2);
    }
    return p + 'Z';
  }
  function placeSplash(host, sp) {
    const range = firstWord(host);
    if (!range) return;
    const wr = range.getBoundingClientRect(), hr = host.getBoundingClientRect();
    if (!wr.width) return;
    const w = Math.round(Math.max(44, wr.width * 1.16 + 16)), h = Math.round(Math.max(30, wr.height * 0.86));
    sp.style.left = f(wr.left - hr.left + wr.width / 2 - w / 2) + 'px';
    sp.style.top = f(wr.top - hr.top + wr.height * 0.54 - h / 2) + 'px';
    sp.style.width = w + 'px'; sp.style.height = h + 'px';
    if (sp._w === w && sp._h === h) return;
    sp._w = w; sp._h = h;
    const r = rng(hash(location.pathname));
    const s = svg(w, h, 'sk-splash-art');
    const g = d.createElementNS(NS, 'g');
    g.setAttribute('filter', 'url(#sk-bleed)');
    const body = d.createElementNS(NS, 'path');
    body.setAttribute('d', blob(r, w, h));
    body.setAttribute('class', 'sk-splash-wash');
    g.appendChild(body);
    const drops = 3 + Math.floor(r() * 3);
    for (let i = 0; i < drops; i++) {
      const c = d.createElementNS(NS, 'circle'), side = r() > 0.5 ? 1 : -1;
      c.setAttribute('cx', f(w / 2 + side * (w / 2 + 3 + r() * 16)));
      c.setAttribute('cy', f(h * (0.15 + r() * 0.8)));
      c.setAttribute('r', f(1.3 + r() * 3.2));
      c.setAttribute('class', 'sk-splash-drop');
      g.appendChild(c);
    }
    s.appendChild(g);
    sp.replaceChildren(s);
  }
  function splash() {
    const host = d.querySelector('[data-splash]') || [...d.querySelectorAll('main h1, h1')].find((h) => !h.closest('.rl, .ui-sr-only, [hidden]'));
    if (!host || host.querySelector('.sk-splash')) return;
    const sp = d.createElement('span');
    sp.className = 'sk-splash';
    sp.setAttribute('aria-hidden', 'true');
    host.classList.add('sk-splash-host');
    host.prepend(sp);
    placeSplash(host, sp);
    if (still || !host.classList.contains('sk-write')) setTimeout(() => sp.classList.add('is-wet'), still ? 0 : 300);
    if (ro) new ResizeObserver(() => requestAnimationFrame(() => placeSplash(host, sp))).observe(host);
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(() => placeSplash(host, sp));
  }

  /* ---------- 5. the current page, circled ---------- */
  function circleCurrent() {
    d.querySelectorAll('.ui-nav-link.is-active, .admin-side-link.active, .admin-side-link[aria-current="page"]').forEach((el) => {
      const draw = () => {
        const w = el.offsetWidth, h = el.offsetHeight;
        if (w < 4) return;
        const s = svg(w, h, 'sk-loop');
        s.appendChild(path(loop(rng(hash(el.textContent || 'x')), w, h), 'sk-s1'));
        const old = el.querySelector(':scope > .sk-loop');
        if (old) old.replaceWith(s); else el.appendChild(s);
        if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
        requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('sk-drawn')));
      };
      draw();
      if (d.fonts && d.fonts.ready) d.fonts.ready.then(draw);
    });
  }

  function scan(scope) { scanWriting(scope); scanOutlines(scope); scanFigures(scope); }
  function start() {
    root.classList.add('sk-js');
    scan(d);
    splash();
    circleCurrent();
    tick();
    /* content added later (feeds, filters, app panels) gets drawn too */
    if ('MutationObserver' in window) {
      let pending = false;
      /* the runtime's own strokes, splashes and ink spans are not new content */
      const OWN = '.sk-line, .sk-loop, .sk-splash, .sk-ink, .sk-panorama';
      const foreign = (n) => n.nodeType === 1 && !n.matches(OWN) && !(n.parentElement && n.parentElement.closest('svg.sk-line, svg.sk-loop, .sk-splash'));
      new MutationObserver((records) => {
        if (pending || !records.some((r) => [...r.addedNodes].some(foreign))) return;
        pending = true;
        setTimeout(() => { pending = false; scan(d); }, 150);
      }).observe(d.body, { childList: true, subtree: true });
    }
  }
  window.YE_SKETCH = { scan };
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', start); else start();
})();
