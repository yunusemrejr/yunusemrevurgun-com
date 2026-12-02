/* Small ink things that change from visit to visit.

   1. A skyline along the top edge of the footer, cut in the footer's own ink: pines, a gold birch, a cottage with
      a lit window, a dome and minarets, the snowbound fuel stop with its red flag, a ferry, gulls, and the moon when
      it is night in Istanbul. Which pieces appear, and where, is drawn again on every page view.
   2. Now and then one drifter crosses the page margin: a birch leaf, a gull, or a few snowflakes in winter.
      Never more than one at a time, never under reduced motion or a hidden tab.

   Everything is aria-hidden and ignores the pointer. No dependencies; drawn in the page's own SVG. */
(function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var GOLD = '#E3A227', RED = '#E30A17', PAPER = '#FBFCF9';
  var R = Math.random;
  function rr(a, b) { return a + R() * (b - a); }
  function pick(list) { return list[Math.floor(R() * list.length)]; }
  function f(n) { return Math.round(n * 10) / 10; }
  function el(name, attrs, parent) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  /* a hand-drawn polygon: every vertex nudged a little so no two pieces are identical */
  function poly(pts, x, j) {
    j = j == null ? 0.6 : j;
    return 'M' + pts.map(function (p) { return f(x + p[0] + rr(-j, j)) + ' ' + f(p[1] + rr(-j, j)); }).join('L') + 'Z';
  }
  function ellipse(cx, cy, rx, ry) {
    return 'M' + f(cx - rx) + ' ' + f(cy) + 'a' + f(rx) + ' ' + f(ry) + ' 0 1 0 ' + f(2 * rx) + ' 0a' + f(rx) + ' ' + f(ry) + ' 0 1 0 ' + f(-2 * rx) + ' 0Z';
  }

  var hour = (function () {
    try { return +new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Europe/Istanbul' }).format(new Date()); }
    catch (e) { return new Date().getHours(); }
  })();
  var night = hour >= 19 || hour < 6;
  var month = new Date().getMonth(); /* 0 = January */
  var winter = month === 11 || month <= 1;
  var autumn = month >= 8 && month <= 10;

  /* ---------- skyline pieces: each draws at x on the ground line y = 0 (up is negative) and returns its width ---------- */
  var PIECES = {
    pine: function (g, x, s) {
      var h = rr(22, 40) * s, w = h * rr(0.42, 0.52), t = [];
      var tiers = 4;
      t.push([0, -h]);
      for (var i = 1; i <= tiers; i++) {
        var y = -h + (h * 0.86) * i / tiers, wi = w * (0.28 + 0.72 * i / tiers) / 2;
        t.push([wi, y]); if (i < tiers) t.push([wi * 0.45, y]);
      }
      t.push([w * 0.07, -h * 0.12]); t.push([w * 0.07, 0]); t.push([-w * 0.07, 0]); t.push([-w * 0.07, -h * 0.12]);
      for (var k = tiers; k >= 1; k--) {
        var y2 = -h + (h * 0.86) * k / tiers, wk = w * (0.28 + 0.72 * k / tiers) / 2;
        if (k < tiers) t.push([-wk * 0.45, y2]);
        t.push([-wk, y2]);
      }
      el('path', { d: poly(t, x, 0.5 * s) }, g);
      return w;
    },
    scots: function (g, x, s) {
      var h = rr(34, 48) * s, lean = rr(-3, 3) * s, d = '';
      d += poly([[-1.1 * s, 0], [1.1 * s, 0], [lean + 0.7 * s, -h * 0.9], [lean - 0.7 * s, -h * 0.9]], x, 0.2);
      var pads = 3 + Math.floor(R() * 2);
      for (var i = 0; i < pads; i++) {
        var py = -h * (0.62 + 0.38 * i / pads) + rr(-2, 2) * s, side = i % 2 ? 1 : -1;
        var px = lean * (0.6 + 0.4 * i / pads) + side * rr(2, 6) * s * (1 - i / pads);
        d += ellipse(x + px, py, rr(6, 9.5) * s * (1 - 0.25 * i / pads), rr(2.4, 3.4) * s);
        d += poly([[lean * 0.7, py + 3 * s], [px, py + 0.5], [px, py + 1.4], [lean * 0.7, py + 4.2 * s]], x, 0.2);
      }
      el('path', { d: d }, g);
      return 18 * s;
    },
    birch: function (g, x, s) {
      var h = rr(30, 40) * s, d = '';
      d += poly([[-0.9 * s, 0], [0.9 * s, 0], [0.5 * s, -h * 0.55], [-4 * s, -h * 0.8], [-3.4 * s, -h * 0.82], [0, -h * 0.6], [4.2 * s, -h * 0.84], [4.8 * s, -h * 0.82], [0.6 * s, -h * 0.5], [-0.5 * s, -h * 0.55]], x, 0.15);
      el('path', { d: d }, g);
      var crown = el('g', { fill: GOLD }, g), c = '';
      for (var i = 0; i < 7; i++) c += ellipse(x + rr(-8, 8) * s, -h * rr(0.78, 0.98), rr(2.6, 4.2) * s, rr(2, 3) * s);
      el('path', { d: c }, crown);
      return 20 * s;
    },
    cottage: function (g, x, s) {
      var w = rr(16, 20) * s, h = rr(9, 11) * s, roof = h * 0.9;
      el('path', { d: poly([[-w / 2, 0], [-w / 2, -h], [-w / 2 - 1.6 * s, -h], [0, -h - roof], [w / 2 + 1.6 * s, -h], [w / 2, -h], [w / 2, 0]], x, 0.3)
        + poly([[w * 0.2, -h - roof * 0.35], [w * 0.2, -h - roof * 0.95], [w * 0.32, -h - roof * 0.95], [w * 0.32, -h - roof * 0.2]], x, 0.1) }, g);
      el('rect', { x: f(x - w * 0.3), y: f(-h * 0.72), width: f(3.4 * s), height: f(3.4 * s), fill: GOLD }, g);
      if (R() < 0.7) el('path', { d: 'M' + f(x + w * 0.26) + ' ' + f(-h - roof - 1) + 'c-2 -3 2 -5 0 -8s2 -5 1 -8', fill: 'none', stroke: 'currentColor', 'stroke-width': 0.9, opacity: 0.45, 'stroke-linecap': 'round' }, g);
      return w + 4 * s;
    },
    mosque: function (g, x, s) {
      var d = '', r = rr(8, 10) * s, base = 7 * s;
      d += poly([[-r - 5 * s, 0], [-r - 5 * s, -base], [r + 5 * s, -base], [r + 5 * s, 0]], x, 0.2);
      d += 'M' + f(x - r) + ' ' + f(-base) + 'a' + f(r) + ' ' + f(r * 0.95) + ' 0 0 1 ' + f(2 * r) + ' 0Z';
      d += 'M' + f(x - r - 5 * s) + ' ' + f(-base) + 'a' + f(3.4 * s) + ' ' + f(3.2 * s) + ' 0 0 1 ' + f(6.8 * s) + ' 0Z';
      d += 'M' + f(x + r - 1.8 * s) + ' ' + f(-base) + 'a' + f(3.4 * s) + ' ' + f(3.2 * s) + ' 0 0 1 ' + f(6.8 * s) + ' 0Z';
      d += poly([[-0.4 * s, -base - r * 0.95], [0.4 * s, -base - r * 0.95], [0, -base - r * 0.95 - 4 * s]], x, 0);
      var mins = R() < 0.5 ? [-1, 1] : [1];
      mins.forEach(function (side) {
        var mx = side * (r + rr(8, 11) * s), mh = rr(28, 36) * s;
        d += poly([[mx - 1.2 * s, 0], [mx + 1.2 * s, 0], [mx + 1 * s, -mh], [mx, -mh - 6 * s], [mx - 1 * s, -mh]], x, 0.1);
        d += poly([[mx - 2.2 * s, -mh * 0.72], [mx + 2.2 * s, -mh * 0.72], [mx + 2.2 * s, -mh * 0.72 + 1.2 * s], [mx - 2.2 * s, -mh * 0.72 + 1.2 * s]], x, 0);
      });
      el('path', { d: d }, g);
      return 2 * (r + 13 * s);
    },
    station: function (g, x, s) {
      var w = 30 * s, h = 9 * s, d = '';
      d += poly([[-w / 2, 0], [-w / 2, -h], [-w / 2 - 0.8 * s, -h], [-w / 2 - 0.8 * s, -h - 1.4 * s], [w / 2 + 0.8 * s, -h - 1.4 * s], [w / 2 + 0.8 * s, -h], [w / 2, -h], [w / 2, 0]], x, 0.2);
      /* antenna mast */
      d += poly([[-w * 0.4, -h - 1.4 * s], [-w * 0.4 + 0.7 * s, -h - 1.4 * s], [-w * 0.4 + 0.7 * s, -h - 11 * s], [-w * 0.4, -h - 11 * s]], x, 0);
      d += poly([[-w * 0.4 - 3 * s, -h - 9 * s], [-w * 0.4 + 3.6 * s, -h - 9 * s], [-w * 0.4 + 3.6 * s, -h - 8.4 * s], [-w * 0.4 - 3 * s, -h - 8.4 * s]], x, 0);
      /* pumps and the canopy post on the island in front */
      [-w * 0.32, -w * 0.08].forEach(function (px) { d += poly([[px - 1.5 * s, 0], [px - 1.5 * s, -5.4 * s], [px + 1.5 * s, -5.4 * s], [px + 1.5 * s, 0]], x - 13 * s, 0.15); });
      d += poly([[-w * 0.2 - 0.4 * s, 0], [-w * 0.2 + 0.4 * s, 0], [-w * 0.2 + 0.4 * s, -12 * s], [-w * 0.2 - 0.4 * s, -12 * s]], x - 13 * s, 0);
      el('path', { d: d }, g);
      /* red bollards and the lit sign disc */
      [-w * 0.44, w * 0.04].forEach(function (bx) { el('rect', { x: f(x - 13 * s + bx), y: f(-4 * s), width: f(1.1 * s), height: f(4 * s), fill: RED }, g); });
      el('circle', { cx: f(x - w * 0.3), cy: f(-h * 0.62), r: f(1.6 * s), fill: RED }, g);
      /* the flag over the door: red, a white crescent and star */
      var fx = x - w * 0.1, fy = -h - 7.5 * s;
      el('path', { d: 'M' + f(fx) + ' ' + f(-h - 1.4 * s) + 'V' + f(fy - 0.5 * s), stroke: 'currentColor', 'stroke-width': 0.7, fill: 'none' }, g);
      el('rect', { x: f(fx), y: f(fy - 0.5 * s), width: f(7.5 * s), height: f(5 * s), fill: RED }, g);
      el('circle', { cx: f(fx + 2.9 * s), cy: f(fy + 2 * s), r: f(1.5 * s), fill: PAPER }, g);
      el('circle', { cx: f(fx + 3.3 * s), cy: f(fy + 2 * s), r: f(1.2 * s), fill: RED }, g);
      el('circle', { cx: f(fx + 5 * s), cy: f(fy + 2 * s), r: f(0.5 * s), fill: PAPER }, g);
      return w + 26 * s;
    },
    ferry: function (g, x, s) {
      var d = '';
      d += poly([[-17 * s, -2 * s], [15 * s, -2 * s], [19 * s, -5.5 * s], [-19 * s, -5.5 * s]], x, 0.2);
      d += poly([[-13 * s, -5.5 * s], [13 * s, -5.5 * s], [12 * s, -9.5 * s], [-12 * s, -9.5 * s]], x, 0.2);
      d += poly([[-8 * s, -9.5 * s], [8 * s, -9.5 * s], [7.5 * s, -12.5 * s], [-7.5 * s, -12.5 * s]], x, 0.2);
      d += poly([[1.5 * s, -12.5 * s], [4.5 * s, -12.5 * s], [4.8 * s, -17 * s], [1.2 * s, -17 * s]], x, 0.1);
      el('path', { d: d }, g);
      for (var i = -10; i <= 10; i += 3.4) el('rect', { x: f(x + i * s), y: f(-8.4 * s), width: f(1.6 * s), height: f(1.6 * s), fill: PAPER, opacity: night ? 0.9 : 0.55 }, g);
      el('path', { d: 'M' + f(x - 24 * s) + ' ' + f(-0.6 * s) + 'h' + f(9 * s) + 'M' + f(x + 18 * s) + ' ' + f(-1.2 * s) + 'h' + f(7 * s), stroke: 'currentColor', 'stroke-width': 0.9, opacity: 0.5, 'stroke-linecap': 'round' }, g);
      return 48 * s;
    }
  };
  var LAND = ['pine', 'pine', 'scots', 'pine', 'scots', 'cottage', 'birch'];
  var LANDMARKS = ['mosque', 'station', 'ferry', 'cottage', 'station', 'mosque'];

  function gulls(g, x, y, s) {
    var n = 1 + Math.floor(R() * 3), d = '';
    for (var i = 0; i < n; i++) {
      var gx = x + rr(-14, 14) * s, gy = y + rr(-5, 5) * s, w = rr(2.6, 3.6) * s;
      d += 'M' + f(gx - w) + ' ' + f(gy) + 'q' + f(w / 2) + ' ' + f(-w * 0.7) + ' ' + f(w) + ' 0q' + f(w / 2) + ' ' + f(-w * 0.7) + ' ' + f(w) + ' 0';
    }
    el('path', { d: d, fill: 'none', stroke: 'currentColor', 'stroke-width': 1, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: 0.6 }, g);
  }

  function skyline(footer) {
    var old = footer.querySelector(':scope > .ui-horizon');
    if (old) old.remove();
    var W = footer.clientWidth;
    if (!W) return;
    var narrow = W < 640, s = narrow ? 1 : 1.4, H = Math.round(62 * s);
    var svg = el('svg', { class: 'ui-horizon', width: W, height: H, viewBox: '0 ' + (-H + 2) + ' ' + W + ' ' + H, 'aria-hidden': 'true', focusable: 'false' });
    var bg = getComputedStyle(footer).backgroundColor;
    if (bg && !/rgba\(.*,\s*0\)$|transparent/.test(bg)) svg.style.color = bg;
    var g = el('g', { fill: 'currentColor' }, svg);

    /* the ground: a low, uneven ridge so the footer edge reads as land, not a ruler line */
    var ground = 'M0 2', gx = 0;
    while (gx < W) { var step = rr(60, 160); gx = Math.min(W, gx + step); ground += 'Q' + f(gx - step / 2) + ' ' + f(rr(-4, 0.5)) + ' ' + f(gx) + ' ' + f(rr(-1.2, 0.6)); }
    ground += 'L' + W + ' 2Z';
    el('path', { d: ground }, g);

    /* one or two landmarks, and clusters of trees and cottages between open stretches, across the full width */
    var marks = narrow ? [rr(0.25, 0.75) * W] : (R() < 0.6 ? [rr(0.14, 0.4) * W, rr(0.6, 0.88) * W] : [rr(0.3, 0.8) * W]);
    var kinds = LANDMARKS.slice(), clear = [];
    marks.forEach(function (mx) {
      var kind = kinds.splice(Math.floor(R() * kinds.length), 1)[0];
      kinds = kinds.filter(function (k) { return k !== kind; });
      var half = PIECES[kind](g, mx, s) / 2;
      clear.push([mx - half - 8 * s, mx + half + 8 * s]);
    });
    var x = rr(6, 40), birches = 0;
    while (x < W - 10) {
      var hit = clear.filter(function (c) { return x > c[0] - 10 * s && x < c[1]; })[0];
      if (hit) { x = hit[1] + rr(4, 20) * s; continue; }
      if (R() < 0.2) { x += rr(40, 130) * s; continue; } /* open stretch */
      var n = 2 + Math.floor(R() * 4);
      for (var i = 0; i < n && x < W - 10; i++) {
        if (clear.some(function (c) { return x > c[0] - 10 * s && x < c[1]; })) break;
        var kind = pick(LAND);
        if (kind === 'birch' && birches++) kind = 'pine';
        PIECES[kind](g, x, s * rr(0.8, 1.12));
        x += rr(9, 20) * s;
      }
      x += rr(10, 34) * s;
    }
    for (var k = 0; k < 1 + Math.floor(R() * 2); k++) gulls(g, rr(0.1, 0.9) * W, -H * rr(0.6, 0.8), s);
    if (night) {
      var mx = rr(0.55, 0.92) * W, my = -H * 0.72, mr = 5.5 * s;
      el('path', { d: 'M' + f(mx) + ' ' + f(my - mr) + 'A' + f(mr) + ' ' + f(mr) + ' 0 1 0 ' + f(mx) + ' ' + f(my + mr) + 'A' + f(mr * 0.7) + ' ' + f(mr) + ' 0 1 1 ' + f(mx) + ' ' + f(my - mr) + 'Z', fill: GOLD, transform: 'rotate(-24 ' + f(mx) + ' ' + f(my) + ')' }, g);
    }
    footer.insertBefore(svg, footer.firstChild);
  }

  /* ---------- drifters ---------- */
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var lite = document.documentElement.getAttribute('data-motion') === 'lite';
  var busy = false, shown = 0;

  function leafSvg() {
    var svg = el('svg', { viewBox: '-8 -5 16 10', width: 18, height: 12 });
    el('path', { d: 'M-6.5 0C-3 -4.4 3.4 -4.2 6.6 0 3.4 4.2 -3 4.4 -6.5 0Z', fill: GOLD, stroke: '#17201B', 'stroke-width': 1.1, 'stroke-linejoin': 'round' }, svg);
    el('path', { d: 'M-6.5 0H5', stroke: '#B9781A', 'stroke-width': 0.8, 'stroke-linecap': 'round' }, svg);
    return svg;
  }
  function gullSvg() {
    var svg = el('svg', { viewBox: '-12 -6 24 10', width: 30, height: 12 });
    el('path', { d: 'M-11 -1Q-6 -6 0 0Q6 -6 11 -1', fill: 'none', stroke: '#17201B', 'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, svg);
    return svg;
  }
  function flakeSvg() {
    var svg = el('svg', { viewBox: '-5 -5 10 10', width: 9, height: 9 });
    el('path', { d: 'M0 -4V4M-3.5 -2 3.5 2M-3.5 2 3.5 -2', stroke: '#6E8FB4', 'stroke-width': 1.1, 'stroke-linecap': 'round' }, svg);
    return svg;
  }

  function launch(node, frames, ms, done) {
    node.setAttribute('class', 'ui-drifter');
    node.setAttribute('aria-hidden', 'true');
    document.body.appendChild(node);
    var a = node.animate(frames, { duration: ms, easing: 'linear', fill: 'forwards' });
    a.onfinish = a.oncancel = function () { node.remove(); if (done) done(); };
  }
  function margin() {
    var vw = window.innerWidth, main = document.querySelector('.ui-main .ui-section') || document.querySelector('main');
    var rect = main ? main.getBoundingClientRect() : { left: vw * 0.1, right: vw * 0.9 };
    var left = Math.max(8, rect.left), right = Math.max(8, vw - rect.right);
    if (left > 70 || right > 70) {
      return R() < 0.5 && left > 70 ? rr(12, left - 24) : vw - rr(12, Math.max(24, right - 24));
    }
    return rr(0.05, 0.95) * vw;
  }
  function drift() {
    if (busy || document.hidden || shown >= 6) return;
    busy = true; shown++;
    var vh = window.innerHeight, vw = window.innerWidth;
    var kinds = ['gull'];
    if (autumn || month === 3 || month === 4) kinds.push('leaf', 'leaf');
    else kinds.push('leaf');
    if (winter || month === 10) kinds.push('snow');
    var kind = pick(kinds), end = function () { busy = false; };
    if (kind === 'leaf') {
      var x0 = margin(), sway = rr(30, 70) * (R() < 0.5 ? -1 : 1), frames = [];
      for (var i = 0; i <= 8; i++) {
        var p = i / 8;
        frames.push({ transform: 'translate(' + f(x0 + Math.sin(p * Math.PI * 2.2) * sway) + 'px,' + f(-30 + p * (vh + 60)) + 'px) rotate(' + f(Math.sin(p * 9) * 70 + p * 140) + 'deg)', opacity: p < 0.06 ? p / 0.06 : (p > 0.9 ? (1 - p) / 0.1 : 1) });
      }
      launch(leafSvg(), frames, rr(11000, 16000), end);
    } else if (kind === 'gull') {
      var ltr = R() < 0.5, y = rr(0.12, 0.34) * vh, sx = ltr ? -40 : vw + 40, ex = ltr ? vw + 40 : -40;
      var node = gullSvg();
      launch(node, [
        { transform: 'translate(' + sx + 'px,' + f(y) + 'px) scale(' + (ltr ? 1 : -1) + ',1)', opacity: 0.0 },
        { transform: 'translate(' + f(sx + (ex - sx) * 0.3) + 'px,' + f(y - 18) + 'px) scale(' + (ltr ? 1 : -1) + ',0.7)', opacity: 0.55, offset: 0.3 },
        { transform: 'translate(' + f(sx + (ex - sx) * 0.65) + 'px,' + f(y + 6) + 'px) scale(' + (ltr ? 1 : -1) + ',1)', opacity: 0.55, offset: 0.65 },
        { transform: 'translate(' + ex + 'px,' + f(y - 10) + 'px) scale(' + (ltr ? 1 : -1) + ',0.8)', opacity: 0 }
      ], rr(14000, 20000), end);
    } else {
      var left = 0, n = 5 + Math.floor(R() * 4);
      for (var k = 0; k < n; k++) {
        (function (k) {
          var fx = margin(), dx = rr(-60, 20), dur = rr(9000, 14000);
          setTimeout(function () {
            left++;
            launch(flakeSvg(), [
              { transform: 'translate(' + f(fx) + 'px,-20px) rotate(0deg)', opacity: 0 },
              { transform: 'translate(' + f(fx + dx * 0.5) + 'px,' + f(vh * 0.5) + 'px) rotate(90deg)', opacity: 0.8, offset: 0.5 },
              { transform: 'translate(' + f(fx + dx) + 'px,' + f(vh + 20) + 'px) rotate(180deg)', opacity: 0 }
            ], dur, function () { if (--left === 0) end(); });
          }, k * rr(500, 1400));
        })(k);
      }
    }
  }
  function schedule(first) {
    setTimeout(function () { drift(); schedule(false); }, first ? rr(7000, 16000) : rr(28000, 60000));
  }

  function init() {
    var footer = document.querySelector('.ui-footer');
    if (footer) {
      skyline(footer);
      var lastW = footer.clientWidth, t = 0;
      window.addEventListener('resize', function () {
        clearTimeout(t);
        t = setTimeout(function () { if (Math.abs(footer.clientWidth - lastW) > 40) { lastW = footer.clientWidth; skyline(footer); } }, 250);
      });
    }
    if (!reduce && !lite && 'animate' in Element.prototype) schedule(true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
