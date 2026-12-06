/* Randomized Atelier Ornaments & Footer Horizon.
   1. Deterministic mulberry32 PRNG seeded per page load (and re-seeded via [data-atelier-shuffle]).
   2. Eight procedural fine-line SVG plates in currentColor + var(--color-lit) + var(--color-fog).
   3. Zero-CLS placement: title plate watermark + corner registration marks, up to 2 section divider
      flourishes, enriched Istanbul footer skyline (dawn rays, night moon & constellation), and
      gentle seasonal drifters capped at 4 (gated on !reducedMotion && !lite).
   Pure CSP-safe vanilla JS; every injected SVG is aria-hidden="true" and pointer-events: none. */
(function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var LIT = 'var(--color-lit, #e3a227)';
  var FOG = 'var(--color-fog, #a9c3dc)';
  var RED = '#E30A17';
  var PAPER = '#FBFCF9';

  /* ---------- Deterministic Seeded PRNG (mulberry32) ---------- */
  function freshSeed() {
    if (window.crypto && window.crypto.getRandomValues) {
      var buf = new Uint32Array(1);
      window.crypto.getRandomValues(buf);
      return buf[0] >>> 0;
    }
    return (Math.random() * 0x100000000) >>> 0;
  }

  function mulberry32(seed) {
    var t = seed >>> 0;
    return function () {
      t = (t + 0x6D2B79F5) >>> 0;
      var r = Math.imul(t ^ (t >>> 15), 1 | t);
      r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  function subSeed(seed, salt) {
    return (Math.imul((seed ^ salt) >>> 0, 0x9E3779B1) + salt) >>> 0;
  }

  function makeRng(seed) {
    var r = mulberry32(seed);
    return {
      next: r,
      rr: function (a, b) { return a + r() * (b - a); },
      ri: function (a, b) { return a + Math.floor(r() * (b - a + 1)); },
      pick: function (list) { return list[Math.floor(r() * list.length)]; }
    };
  }

  function f(n) { return Math.round(n * 100) / 100; }

  function el(name, attrs, parent) {
    var n = document.createElementNS(NS, name);
    if (attrs) {
      for (var k in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, k) && attrs[k] !== undefined && attrs[k] !== null) {
          n.setAttribute(k, String(attrs[k]));
        }
      }
    }
    if (parent) parent.appendChild(n);
    return n;
  }

  function makeSvg(viewBox, extraAttrs) {
    var attrs = {
      viewBox: viewBox,
      'aria-hidden': 'true',
      focusable: 'false',
      'pointer-events': 'none'
    };
    if (extraAttrs) {
      for (var k in extraAttrs) {
        if (Object.prototype.hasOwnProperty.call(extraAttrs, k)) attrs[k] = extraAttrs[k];
      }
    }
    return el('svg', attrs);
  }

  /* ---------- Light & Season Awareness ---------- */
  function istanbulHour() {
    try {
      return +new Intl.DateTimeFormat('en-GB', {
        hour: 'numeric',
        hourCycle: 'h23',
        timeZone: 'Europe/Istanbul'
      }).format(new Date());
    } catch (e) {
      return new Date().getHours();
    }
  }

  function getLight() {
    var attr = document.documentElement.getAttribute('data-light');
    if (attr === 'dawn' || attr === 'day' || attr === 'night') return attr;
    var h = istanbulHour();
    if (h >= 19 || h < 6) return 'night';
    if (h >= 6 && h < 9) return 'dawn';
    return 'day';
  }

  var month = new Date().getMonth();
  var winter = month === 11 || month <= 1;
  var autumn = month >= 8 && month <= 10;
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var liteMode = document.documentElement.getAttribute('data-motion') === 'lite';

  /* ---------- 8 Bespoke Procedural Atelier Plates ---------- */
  var PLATES = [
    {
      id: 'compass',
      label: 'Plate I \u00b7 Compass',
      draw: function (svg, rng, compact) {
        var rot = rng.rr(-14, 14);
        var ticks = rng.pick([24, 36, 48]);
        var g = el('g', {
          fill: 'none',
          stroke: 'currentColor',
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
          transform: 'rotate(' + f(rot) + ')'
        }, svg);

        el('circle', { cx: 0, cy: 0, r: 46, 'stroke-width': compact ? 1.8 : 0.9, stroke: FOG, opacity: 0.75 }, g);
        el('circle', { cx: 0, cy: 0, r: 40, 'stroke-width': compact ? 2 : 1.05 }, g);
        el('circle', { cx: 0, cy: 0, r: 11, 'stroke-width': compact ? 1.8 : 0.9, stroke: FOG }, g);

        var td = '';
        for (var i = 0; i < ticks; i++) {
          var a = (i / ticks) * Math.PI * 2;
          var major = i % (ticks / 4) === 0;
          var mid = i % (ticks / 8) === 0;
          var r1 = major ? 36 : (mid ? 37.5 : 38.6);
          var r2 = major ? 44 : 41.5;
          td += 'M' + f(Math.cos(a) * r1) + ' ' + f(Math.sin(a) * r1) + 'L' + f(Math.cos(a) * r2) + ' ' + f(Math.sin(a) * r2);
        }
        el('path', { d: td, 'stroke-width': compact ? 1.5 : 0.8 }, g);

        /* 4 minor intercardinal points */
        var md = '';
        for (var j = 0; j < 4; j++) {
          var ma = (j * Math.PI / 2) + Math.PI / 4;
          var tip = [Math.cos(ma) * 26, Math.sin(ma) * 26];
          var l = [Math.cos(ma - 0.32) * 8, Math.sin(ma - 0.32) * 8];
          var r = [Math.cos(ma + 0.32) * 8, Math.sin(ma + 0.32) * 8];
          md += 'M0 0L' + f(l[0]) + ' ' + f(l[1]) + 'L' + f(tip[0]) + ' ' + f(tip[1]) + 'L' + f(r[0]) + ' ' + f(r[1]) + 'Z';
        }
        el('path', { d: md, 'stroke-width': compact ? 1.8 : 0.95, stroke: FOG }, g);

        /* 4 major cardinal points (skip north half for birch pointer) */
        var cd = '';
        for (var k = 0; k < 4; k++) {
          var ca = k * Math.PI / 2 - Math.PI / 2;
          var cTip = [Math.cos(ca) * 37, Math.sin(ca) * 37];
          var cL = [Math.cos(ca - 0.28) * 9, Math.sin(ca - 0.28) * 9];
          var cR = [Math.cos(ca + 0.28) * 9, Math.sin(ca + 0.28) * 9];
          cd += 'M0 0L' + f(cL[0]) + ' ' + f(cL[1]) + 'L' + f(cTip[0]) + ' ' + f(cTip[1]) + 'L' + f(cR[0]) + ' ' + f(cR[1]) + 'Z';
        }
        el('path', { d: cd, 'stroke-width': compact ? 2.1 : 1.15 }, g);

        /* Birch north pointer */
        el('path', {
          d: 'M0 0L-6.2 -8.6L0 -37Z',
          fill: LIT,
          stroke: LIT,
          'stroke-width': compact ? 1.6 : 0.9,
          opacity: 0.9
        }, g);
        el('circle', { cx: 0, cy: 0, r: 2.6, fill: LIT, stroke: 'none' }, g);
      }
    },
    {
      id: 'birch',
      label: 'Plate II \u00b7 Birch',
      draw: function (svg, rng, compact) {
        var sway = rng.rr(-8, 8);
        var leafCount = rng.ri(6, 9);
        var goldIdx = rng.ri(1, leafCount - 2);
        var g = el('g', {
          fill: 'none',
          stroke: 'currentColor',
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
          transform: 'rotate(' + f(rng.rr(-10, 10)) + ')'
        }, svg);

        /* Subtle botanical frame arc */
        el('circle', { cx: 0, cy: 0, r: 46, stroke: FOG, 'stroke-width': compact ? 1.5 : 0.75, 'stroke-dasharray': '2 4', opacity: 0.7 }, g);

        /* Main stem */
        var x0 = -24, y0 = 36, x1 = 22 + sway * 0.4, y1 = -36;
        var cx1 = -8 + sway, cy1 = 10, cx2 = 12 - sway * 0.5, cy2 = -12;
        el('path', {
          d: 'M' + x0 + ' ' + y0 + 'C' + f(cx1) + ' ' + f(cy1) + ' ' + f(cx2) + ' ' + f(cy2) + ' ' + f(x1) + ' ' + f(y1),
          'stroke-width': compact ? 2.4 : 1.35
        }, g);

        function bezPt(t) {
          var mt = 1 - t;
          return [
            mt * mt * mt * x0 + 3 * mt * mt * t * cx1 + 3 * mt * t * t * cx2 + t * t * t * x1,
            mt * mt * mt * y0 + 3 * mt * mt * t * cy1 + 3 * mt * t * t * cy2 + t * t * t * y1
          ];
        }

        for (var i = 0; i < leafCount; i++) {
          var t = 0.16 + (i / (leafCount - 1)) * 0.78;
          var pt = bezPt(t);
          var side = i % 2 === 0 ? -1 : 1;
          var ang = -55 + side * rng.rr(32, 54) + rng.rr(-8, 8);
          var len = rng.rr(14, 21) * (1 - t * 0.24);
          var wid = len * rng.rr(0.42, 0.54);
          var isLit = i === goldIdx;
          var lg = el('g', {
            transform: 'translate(' + f(pt[0]) + ' ' + f(pt[1]) + ') rotate(' + f(ang) + ')'
          }, g);

          /* Petiole */
          el('path', { d: 'M0 0L' + f(len * 0.22) + ' 0', 'stroke-width': compact ? 1.8 : 0.9 }, lg);

          var sx = len * 0.22;
          var ex = sx + len;
          var leafPath = 'M' + f(sx) + ' 0C' + f(sx + len * 0.28) + ' ' + f(-wid) + ' ' + f(sx + len * 0.72) + ' ' + f(-wid * 0.65) + ' ' + f(ex) + ' 0C' + f(sx + len * 0.72) + ' ' + f(wid * 0.65) + ' ' + f(sx + len * 0.28) + ' ' + f(wid) + ' ' + f(sx) + ' 0Z';

          el('path', {
            d: leafPath,
            fill: isLit ? LIT : 'none',
            'fill-opacity': isLit ? 0.34 : 0,
            stroke: isLit ? LIT : 'currentColor',
            'stroke-width': compact ? 1.9 : 1.05
          }, lg);

          /* Midrib & fine veins */
          if (!compact) {
            var vd = 'M' + f(sx) + ' 0L' + f(ex - 1.5) + ' 0';
            for (var v = 0.3; v <= 0.72; v += 0.21) {
              var vx = sx + len * v;
              vd += 'M' + f(vx) + ' 0L' + f(vx + len * 0.14) + ' ' + f(-wid * 0.42);
              vd += 'M' + f(vx) + ' 0L' + f(vx + len * 0.14) + ' ' + f(wid * 0.42);
            }
            el('path', { d: vd, stroke: isLit ? 'currentColor' : FOG, 'stroke-width': 0.75, opacity: 0.85 }, lg);
          }
        }
      }
    },
    {
      id: 'contours',
      label: 'Plate III \u00b7 Contours',
      draw: function (svg, rng, compact) {
        var rings = compact ? 4 : rng.ri(5, 7);
        var ph1 = rng.rr(0, Math.PI * 2);
        var ph2 = rng.rr(0, Math.PI * 2);
        var amp1 = rng.rr(0.08, 0.18);
        var amp2 = rng.rr(0.05, 0.12);
        var skewX = rng.rr(0.86, 1.14);
        var skewY = rng.rr(0.82, 1.08);
        var knollX = rng.rr(-5, 5);
        var knollY = rng.rr(-5, 5);

        var g = el('g', {
          fill: 'none',
          stroke: 'currentColor',
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round'
        }, svg);

        for (var i = 0; i < rings; i++) {
          var frac = (i + 1) / rings;
          var baseR = 11 + frac * 35;
          var pts = [];
          var steps = 28;
          for (var s = 0; s < steps; s++) {
            var a = (s / steps) * Math.PI * 2;
            var mod = 1 + amp1 * Math.sin(2 * a + ph1 + i * 0.25) + amp2 * Math.cos(3 * a + ph2 - i * 0.18);
            pts.push([
              knollX * (1 - frac) + Math.cos(a) * baseR * mod * skewX,
              knollY * (1 - frac) + Math.sin(a) * baseR * mod * skewY
            ]);
          }
          var d = '';
          for (var p = 0; p < steps; p++) {
            var p0 = pts[p];
            var p1 = pts[(p + 1) % steps];
            var mx = (p0[0] + p1[0]) / 2;
            var my = (p0[1] + p1[1]) / 2;
            if (p === 0) {
              var prev = pts[steps - 1];
              d += 'M' + f((prev[0] + p0[0]) / 2) + ' ' + f((prev[1] + p0[1]) / 2);
            }
            d += 'Q' + f(p0[0]) + ' ' + f(p0[1]) + ' ' + f(mx) + ' ' + f(my);
          }
          d += 'Z';
          var indexRing = i % 2 === 1;
          el('path', {
            d: d,
            stroke: indexRing ? FOG : 'currentColor',
            'stroke-width': compact ? 1.6 : (indexRing ? 0.85 : 1.1),
            opacity: indexRing ? 0.85 : 1
          }, g);
        }

        /* Knoll benchmark symbol */
        if (!compact) {
          el('path', { d: 'M' + f(knollX - 18) + ' ' + f(knollY) + 'H' + f(knollX + 18), stroke: FOG, 'stroke-width': 0.7, 'stroke-dasharray': '2 3' }, g);
        }
        el('path', {
          d: 'M' + f(knollX) + ' ' + f(knollY - 5.5) + 'L' + f(knollX + 5) + ' ' + f(knollY + 3.5) + 'L' + f(knollX - 5) + ' ' + f(knollY + 3.5) + 'Z',
          stroke: LIT,
          'stroke-width': compact ? 1.8 : 1.15
        }, g);
        el('circle', { cx: f(knollX), cy: f(knollY + 0.5), r: 1.4, fill: LIT, stroke: 'none' }, g);
      }
    },
    {
      id: 'astrolabe',
      label: 'Plate IV \u00b7 Astrolabe',
      draw: function (svg, rng, compact) {
        var tilt = rng.rr(-24, 24);
        var alidade = rng.rr(22, 58) * (rng.next() < 0.5 ? 1 : -1);
        var arcs = compact ? 2 : rng.ri(3, 4);
        var g = el('g', {
          fill: 'none',
          stroke: 'currentColor',
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round'
        }, svg);

        /* Outer mater & throne loop */
        el('circle', { cx: 0, cy: 0, r: 44, 'stroke-width': compact ? 2 : 1.15 }, g);
        el('circle', { cx: 0, cy: 0, r: 39, stroke: FOG, 'stroke-width': compact ? 1.5 : 0.85 }, g);
        el('circle', { cx: 0, cy: -48, r: 3.8, 'stroke-width': compact ? 1.8 : 1.05 }, g);

        /* Vernier ticks around upper-right quadrant */
        var td = '';
        var tickStart = -Math.PI / 2;
        var tickSpan = Math.PI * 0.75;
        var tickCount = compact ? 10 : 18;
        for (var i = 0; i <= tickCount; i++) {
          var a = tickStart + (i / tickCount) * tickSpan;
          var rIn = i % 3 === 0 ? 36.5 : 38;
          td += 'M' + f(Math.cos(a) * rIn) + ' ' + f(Math.sin(a) * rIn) + 'L' + f(Math.cos(a) * 44) + ' ' + f(Math.sin(a) * 44);
        }
        el('path', { d: td, 'stroke-width': compact ? 1.4 : 0.8 }, g);

        /* Meridian & latitude arcs */
        var ag = el('g', { transform: 'rotate(' + f(tilt) + ')' }, g);
        el('path', { d: 'M-39 0H39M0 -39V39', stroke: FOG, 'stroke-width': compact ? 1.4 : 0.75, opacity: 0.75 }, ag);
        for (var m = 1; m <= arcs; m++) {
          var rx = (39 * m) / (arcs + 0.4);
          el('ellipse', { cx: 0, cy: 0, rx: f(rx), ry: 39, 'stroke-width': compact ? 1.5 : 0.85 }, ag);
        }
        el('ellipse', { cx: 0, cy: -12, rx: 32, ry: 9, stroke: FOG, 'stroke-width': compact ? 1.4 : 0.85 }, ag);

        /* Alidade bar */
        var rAl = (alidade * Math.PI) / 180;
        var ax = Math.cos(rAl) * 41;
        var ay = Math.sin(rAl) * 41;
        el('path', { d: 'M' + f(-ax) + ' ' + f(-ay) + 'L' + f(ax) + ' ' + f(ay), 'stroke-width': compact ? 2 : 1.2 }, g);

        /* Birch zenith star */
        var zx = Math.cos(rAl) * 24;
        var zy = Math.sin(rAl) * 24;
        el('circle', { cx: f(zx), cy: f(zy), r: 3.4, fill: LIT, stroke: 'none' }, g);
        el('circle', { cx: f(zx), cy: f(zy), r: 6.2, stroke: LIT, 'stroke-width': compact ? 1.4 : 0.85, opacity: 0.8 }, g);
      }
    },
    {
      id: 'lattice',
      label: 'Plate V \u00b7 Lattice',
      draw: function (svg, rng, compact) {
        var yaw = rng.rr(-0.55, 0.55);
        var pitch = rng.rr(0.35, 0.65);
        var r = 36;

        function proj(v) {
          var x1 = v[0] * Math.cos(yaw) - v[2] * Math.sin(yaw);
          var z1 = v[0] * Math.sin(yaw) + v[2] * Math.cos(yaw);
          var y2 = v[1] * Math.cos(pitch) - z1 * Math.sin(pitch);
          var z2 = v[1] * Math.sin(pitch) + z1 * Math.cos(pitch);
          return [x1 * r, y2 * r, z2];
        }

        /* Cuboctahedron / chamfered prism vertices */
        var raw = [
          [0, -1.12, 0],   // 0 top apex
          [0, 1.12, 0],    // 1 bottom apex
          [0.95, -0.35, 0.4],  // 2
          [0.2, -0.35, 1.0],   // 3
          [-0.95, -0.35, 0.4], // 4
          [-0.2, -0.35, -1.0], // 5
          [0.95, 0.35, -0.4],  // 6
          [0.2, 0.35, 0.95],   // 7
          [-0.95, 0.35, -0.4], // 8
          [-0.2, 0.35, -0.95]  // 9
        ];
        var pts = raw.map(proj);

        var edges = [
          [0, 2], [0, 3], [0, 4], [0, 5],
          [2, 3], [3, 4], [4, 5], [5, 2],
          [2, 6], [3, 7], [4, 8], [5, 9],
          [6, 7], [7, 8], [8, 9], [9, 6],
          [1, 6], [1, 7], [1, 8], [1, 9],
          [2, 7], [4, 7]
        ];

        var g = el('g', {
          fill: 'none',
          stroke: 'currentColor',
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round'
        }, svg);

        /* Soft lit facet (top-front triangle) */
        var litIds = rng.next() < 0.5 ? [0, 2, 3] : [0, 3, 4];
        el('path', {
          d: 'M' + f(pts[litIds[0]][0]) + ' ' + f(pts[litIds[0]][1]) +
             'L' + f(pts[litIds[1]][0]) + ' ' + f(pts[litIds[1]][1]) +
             'L' + f(pts[litIds[2]][0]) + ' ' + f(pts[litIds[2]][1]) + 'Z',
          fill: LIT,
          'fill-opacity': 0.22,
          stroke: LIT,
          'stroke-width': compact ? 1.5 : 0.9
        }, g);

        var backD = '', frontD = '';
        edges.forEach(function (e) {
          var a = pts[e[0]], b = pts[e[1]];
          var seg = 'M' + f(a[0]) + ' ' + f(a[1]) + 'L' + f(b[0]) + ' ' + f(b[1]);
          if ((a[2] + b[2]) / 2 < -0.15) backD += seg;
          else frontD += seg;
        });

        if (backD) {
          el('path', { d: backD, stroke: FOG, 'stroke-width': compact ? 1.4 : 0.85, 'stroke-dasharray': '2.5 3', opacity: 0.78 }, g);
        }
        el('path', { d: frontD, 'stroke-width': compact ? 2 : 1.15 }, g);

        pts.forEach(function (p, idx) {
          el('circle', {
            cx: f(p[0]),
            cy: f(p[1]),
            r: idx === 0 ? 2.4 : 1.4,
            fill: idx === 0 ? LIT : 'currentColor',
            stroke: 'none'
          }, g);
        });
      }
    },
    {
      id: 'colophon',
      label: 'Plate VI \u00b7 Colophon',
      draw: function (svg, rng, compact) {
        var grads = rng.pick([32, 40, 48]);
        var rot = rng.rr(-12, 12);
        var g = el('g', {
          fill: 'none',
          stroke: 'currentColor',
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round'
        }, svg);

        el('circle', { cx: 0, cy: 0, r: 46, 'stroke-width': compact ? 2 : 1.1 }, g);
        el('circle', { cx: 0, cy: 0, r: 41, stroke: FOG, 'stroke-width': compact ? 1.4 : 0.75 }, g);
        el('circle', { cx: 0, cy: 0, r: 29, 'stroke-width': compact ? 1.7 : 0.95 }, g);
        el('circle', { cx: 0, cy: 0, r: 24, stroke: FOG, 'stroke-width': compact ? 1.4 : 0.75, 'stroke-dasharray': '2 3' }, g);

        /* Radial graduations */
        var gd = '';
        for (var i = 0; i < grads; i++) {
          var a = (i / grads) * Math.PI * 2 + (rot * Math.PI) / 180;
          var r1 = i % 4 === 0 ? 35 : 38.5;
          gd += 'M' + f(Math.cos(a) * r1) + ' ' + f(Math.sin(a) * r1) + 'L' + f(Math.cos(a) * 41) + ' ' + f(Math.sin(a) * 41);
        }
        el('path', { d: gd, 'stroke-width': compact ? 1.4 : 0.8 }, g);

        /* Crosshair & birch seal diamond */
        el('path', { d: 'M-18 0H-7M7 0H18M0 -18V-9M0 9V18', stroke: FOG, 'stroke-width': compact ? 1.5 : 0.85 }, g);
        el('path', { d: 'M0 -34L3.2 -30.8L0 -27.6L-3.2 -30.8Z', fill: LIT, stroke: 'none' }, g);

        if (!compact) {
          var txt = el('text', {
            x: 0,
            y: 3.2,
            'text-anchor': 'middle',
            fill: 'currentColor',
            stroke: 'none',
            'font-family': 'var(--font-display, inherit)',
            'font-size': '8.2',
            'font-weight': '600',
            'letter-spacing': '0.9'
          }, g);
          txt.textContent = '41\u00b0N \u00b7 29\u00b0E';
        } else {
          el('circle', { cx: 0, cy: 0, r: 3.2, fill: LIT, stroke: 'none' }, g);
        }
      }
    },
    {
      id: 'ridge',
      label: 'Plate VII \u00b7 Ridge',
      draw: function (svg, rng, compact) {
        var pines = compact ? 4 : rng.ri(5, 7);
        var sunX = rng.rr(-22, 22);
        var sunY = rng.rr(-26, -16);
        var g = el('g', {
          fill: 'none',
          stroke: 'currentColor',
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round'
        }, svg);

        /* Vignette frame */
        el('circle', { cx: 0, cy: 0, r: 44, stroke: FOG, 'stroke-width': compact ? 1.6 : 0.85, opacity: 0.75 }, g);

        /* Sun / star disc */
        el('circle', { cx: f(sunX), cy: f(sunY), r: 4.5, stroke: LIT, 'stroke-width': compact ? 1.8 : 1.1 }, g);
        el('circle', { cx: f(sunX), cy: f(sunY), r: 1.8, fill: LIT, stroke: 'none' }, g);

        /* Distant & foreground mountain ridges */
        var r1 = 'M-40 12Q-18 ' + f(rng.rr(-4, 4)) + ' 0 ' + f(rng.rr(4, 10)) + 'T40 12';
        var r2 = 'M-42 20Q-14 ' + f(rng.rr(8, 15)) + ' 4 ' + f(rng.rr(16, 22)) + 'T42 19';
        el('path', { d: r1, stroke: FOG, 'stroke-width': compact ? 1.6 : 0.9 }, g);
        el('path', { d: r2, 'stroke-width': compact ? 1.8 : 1.05 }, g);

        /* Minimalist fine-line pine stand */
        var pd = '';
        for (var i = 0; i < pines; i++) {
          var px = -26 + (i / (pines - 1)) * 52 + rng.rr(-2, 2);
          var py = 18 + rng.rr(-2, 3);
          var ph = rng.rr(14, 24);
          var pw = ph * 0.34;
          pd += 'M' + f(px) + ' ' + f(py) + 'V' + f(py - ph);
          pd += 'M' + f(px - pw * 0.55) + ' ' + f(py - ph * 0.65) + 'L' + f(px) + ' ' + f(py - ph) + 'L' + f(px + pw * 0.55) + ' ' + f(py - ph * 0.65);
          pd += 'M' + f(px - pw * 0.8) + ' ' + f(py - ph * 0.38) + 'L' + f(px) + ' ' + f(py - ph * 0.72) + 'L' + f(px + pw * 0.8) + ' ' + f(py - ph * 0.38);
          pd += 'M' + f(px - pw) + ' ' + f(py - ph * 0.14) + 'L' + f(px) + ' ' + f(py - ph * 0.45) + 'L' + f(px + pw) + ' ' + f(py - ph * 0.14);
        }
        el('path', { d: pd, 'stroke-width': compact ? 1.6 : 0.95 }, g);

        /* Horizon datum line */
        el('path', { d: 'M-36 27H36', stroke: FOG, 'stroke-width': compact ? 1.4 : 0.8 }, g);
      }
    },
    {
      id: 'geodesic',
      label: 'Plate VIII \u00b7 Geodesic',
      draw: function (svg, rng, compact) {
        var ringCount = compact ? 6 : rng.ri(7, 9);
        var baseRot = rng.rr(0, Math.PI * 2);
        var pts = [[rng.rr(-4, 4), rng.rr(-4, 4)]];

        for (var i = 0; i < ringCount; i++) {
          var a = baseRot + (i / ringCount) * Math.PI * 2 + rng.rr(-0.16, 0.16);
          var rad = i % 2 === 0 ? rng.rr(32, 42) : rng.rr(20, 29);
          pts.push([Math.cos(a) * rad, Math.sin(a) * rad]);
        }

        var g = el('g', {
          fill: 'none',
          stroke: 'currentColor',
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round'
        }, svg);

        /* Triangulation spokes + perimeter + chord braces */
        var primary = '', secondary = '';
        for (var j = 1; j <= ringCount; j++) {
          var next = j === ringCount ? 1 : j + 1;
          var skip = ((j + 1) % ringCount) + 1;
          primary += 'M' + f(pts[j][0]) + ' ' + f(pts[j][1]) + 'L' + f(pts[next][0]) + ' ' + f(pts[next][1]);
          if (j % 2 === 1) {
            primary += 'M' + f(pts[0][0]) + ' ' + f(pts[0][1]) + 'L' + f(pts[j][0]) + ' ' + f(pts[j][1]);
          } else {
            secondary += 'M' + f(pts[0][0]) + ' ' + f(pts[0][1]) + 'L' + f(pts[j][0]) + ' ' + f(pts[j][1]);
          }
          if (!compact && j % 3 === 0) {
            secondary += 'M' + f(pts[j][0]) + ' ' + f(pts[j][1]) + 'L' + f(pts[skip][0]) + ' ' + f(pts[skip][1]);
          }
        }

        el('path', { d: secondary, stroke: FOG, 'stroke-width': compact ? 1.4 : 0.85, 'stroke-dasharray': '2 2.5', opacity: 0.85 }, g);
        el('path', { d: primary, 'stroke-width': compact ? 1.8 : 1.05 }, g);

        var litIdx = rng.ri(1, ringCount);
        pts.forEach(function (p, idx) {
          var isLit = idx === litIdx;
          el('circle', {
            cx: f(p[0]),
            cy: f(p[1]),
            r: isLit ? 3.2 : (idx === 0 ? 2.4 : 1.9),
            fill: isLit ? LIT : 'var(--color-bg-primary, #eef2ee)',
            stroke: isLit ? LIT : 'currentColor',
            'stroke-width': compact ? 1.6 : 1
          }, g);
        });
      }
    }
  ];

  /* ---------- Corner Registration Marks ---------- */
  function drawCornerMark(corner, style) {
    var svg = makeSvg('0 0 18 18');
    var g = el('g', {
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 1,
      'stroke-linecap': 'square'
    }, svg);

    var isRight = corner === 'tr' || corner === 'br';
    var isBottom = corner === 'bl' || corner === 'br';
    var x0 = isRight ? 16 : 2;
    var y0 = isBottom ? 16 : 2;
    var dx = isRight ? -1 : 1;
    var dy = isBottom ? -1 : 1;

    if (style === 'miter') {
      el('path', { d: 'M' + x0 + ' ' + (y0 + dy * 10) + 'V' + y0 + 'H' + (x0 + dx * 10) }, g);
      el('path', { d: 'M' + (x0 + dx * 3.5) + ' ' + (y0 + dy * 3.5) + 'L' + (x0 + dx * 6.5) + ' ' + (y0 + dy * 6.5), stroke: LIT, 'stroke-width': 0.9 }, g);
    } else if (style === 'hairline') {
      el('path', { d: 'M' + x0 + ' ' + (y0 + dy * 12) + 'V' + y0 + 'H' + (x0 + dx * 12), stroke: FOG }, g);
      el('path', { d: 'M' + (x0 + dx * 3) + ' ' + y0 + 'V' + (y0 + dy * 5) + 'M' + x0 + ' ' + (y0 + dy * 3) + 'H' + (x0 + dx * 5) }, g);
    } else {
      el('circle', { cx: x0 + dx * 2, cy: y0 + dy * 2, r: 1.6, fill: 'currentColor', stroke: 'none' }, g);
      el('circle', { cx: x0 + dx * 8, cy: y0 + dy * 2, r: 1, fill: LIT, stroke: 'none' }, g);
      el('circle', { cx: x0 + dx * 2, cy: y0 + dy * 8, r: 1, fill: FOG, stroke: 'none' }, g);
    }
    return svg;
  }

  function renderHostDecor(host, plateIdx, seed) {
    if (!host) return;
    host.classList.add('has-atelier-plate');

    var wm = host.querySelector(':scope > .ui-atelier-watermark');
    if (!wm) {
      wm = document.createElement('div');
      wm.className = 'ui-atelier-watermark';
      wm.setAttribute('aria-hidden', 'true');
      host.insertBefore(wm, host.firstChild);
    }
    wm.textContent = '';
    var wmSvg = makeSvg('-56 -56 112 112');
    PLATES[plateIdx].draw(wmSvg, makeRng(subSeed(seed, 101)), false);
    wm.appendChild(wmSvg);

    var reg = host.querySelector(':scope > .ui-atelier-reg');
    if (!reg) {
      reg = document.createElement('div');
      reg.className = 'ui-atelier-reg';
      reg.setAttribute('aria-hidden', 'true');
      host.insertBefore(reg, host.firstChild);
    }
    reg.textContent = '';
    var regRng = makeRng(subSeed(seed, 202));
    var regStyle = regRng.pick(['miter', 'hairline', 'dots']);
    ['tl', 'tr', 'bl', 'br'].forEach(function (corner) {
      var mark = document.createElement('span');
      mark.className = 'ui-atelier-reg-mark';
      mark.setAttribute('data-corner', corner);
      mark.appendChild(drawCornerMark(corner, regStyle));
      reg.appendChild(mark);
    });
  }

  /* ---------- Section Divider Flourishes (max 2: 2nd & 4th sections) ---------- */
  function renderDividers(plateIdx, seed) {
    var sections = document.querySelectorAll('.ui-main > .ui-section');
    var targets = [1, 3];
    targets.forEach(function (secIdx, slot) {
      var sec = sections[secIdx];
      if (!sec || !sec.parentNode) return;
      var prev = sec.previousElementSibling;
      var rule = (prev && prev.classList && prev.classList.contains('ui-atelier-rule')) ? prev : null;
      if (!rule) {
        rule = document.createElement('div');
        rule.className = 'ui-atelier-rule';
        rule.setAttribute('aria-hidden', 'true');
        var left = document.createElement('span');
        left.className = 'ui-atelier-rule-line';
        var glyph = document.createElement('span');
        glyph.className = 'ui-atelier-rule-glyph';
        var right = document.createElement('span');
        right.className = 'ui-atelier-rule-line';
        rule.appendChild(left);
        rule.appendChild(glyph);
        rule.appendChild(right);
        sec.parentNode.insertBefore(rule, sec);
      }
      var holder = rule.querySelector('.ui-atelier-rule-glyph');
      if (!holder) return;
      holder.textContent = '';
      var divPlate = (plateIdx + 2 + slot * 3) % PLATES.length;
      var svg = makeSvg('-52 -52 104 104');
      PLATES[divPlate].draw(svg, makeRng(subSeed(seed, 303 + slot * 37)), true);
      holder.appendChild(svg);
    });
  }

  /* ---------- Upgraded Randomized Footer Skyline ---------- */
  function poly(pts, x, j, rng) {
    j = j == null ? 0.6 : j;
    return 'M' + pts.map(function (p) {
      return f(x + p[0] + rng.rr(-j, j)) + ' ' + f(p[1] + rng.rr(-j, j));
    }).join('L') + 'Z';
  }

  function ellipsePath(cx, cy, rx, ry) {
    return 'M' + f(cx - rx) + ' ' + f(cy) +
      'a' + f(rx) + ' ' + f(ry) + ' 0 1 0 ' + f(2 * rx) + ' 0' +
      'a' + f(rx) + ' ' + f(ry) + ' 0 1 0 ' + f(-2 * rx) + ' 0Z';
  }

  var PIECES = {
    pine: function (g, x, s, rng) {
      var h = rng.rr(24, 42) * s, w = h * rng.rr(0.42, 0.52), t = [];
      var tiers = rng.ri(4, 5);
      t.push([0, -h]);
      for (var i = 1; i <= tiers; i++) {
        var y = -h + (h * 0.86) * i / tiers;
        var wi = w * (0.28 + 0.72 * i / tiers) / 2;
        t.push([wi, y]);
        if (i < tiers) t.push([wi * 0.44, y]);
      }
      t.push([w * 0.07, -h * 0.12], [w * 0.07, 0], [-w * 0.07, 0], [-w * 0.07, -h * 0.12]);
      for (var k = tiers; k >= 1; k--) {
        var y2 = -h + (h * 0.86) * k / tiers;
        var wk = w * (0.28 + 0.72 * k / tiers) / 2;
        if (k < tiers) t.push([-wk * 0.44, y2]);
        t.push([-wk, y2]);
      }
      el('path', { d: poly(t, x, 0.5 * s, rng) }, g);
      return w;
    },
    scots: function (g, x, s, rng) {
      var h = rng.rr(34, 48) * s, lean = rng.rr(-3, 3) * s, d = '';
      d += poly([[-1.1 * s, 0], [1.1 * s, 0], [lean + 0.7 * s, -h * 0.9], [lean - 0.7 * s, -h * 0.9]], x, 0.2, rng);
      var pads = 3 + Math.floor(rng.next() * 2);
      for (var i = 0; i < pads; i++) {
        var py = -h * (0.62 + 0.38 * i / pads) + rng.rr(-2, 2) * s;
        var side = i % 2 ? 1 : -1;
        var px = lean * (0.6 + 0.4 * i / pads) + side * rng.rr(2, 6) * s * (1 - i / pads);
        d += ellipsePath(x + px, py, rng.rr(6, 9.5) * s * (1 - 0.25 * i / pads), rng.rr(2.4, 3.4) * s);
        d += poly([[lean * 0.7, py + 3 * s], [px, py + 0.5], [px, py + 1.4], [lean * 0.7, py + 4.2 * s]], x, 0.2, rng);
      }
      el('path', { d: d }, g);
      return 18 * s;
    },
    birch: function (g, x, s, rng) {
      var h = rng.rr(30, 42) * s, d = '';
      d += poly([
        [-0.9 * s, 0], [0.9 * s, 0], [0.5 * s, -h * 0.55],
        [-4 * s, -h * 0.8], [-3.4 * s, -h * 0.82], [0, -h * 0.6],
        [4.2 * s, -h * 0.84], [4.8 * s, -h * 0.82], [0.6 * s, -h * 0.5], [-0.5 * s, -h * 0.55]
      ], x, 0.15, rng);
      el('path', { d: d }, g);
      var crown = el('g', { fill: LIT }, g), c = '';
      for (var i = 0; i < 8; i++) {
        c += ellipsePath(x + rng.rr(-8.5, 8.5) * s, -h * rng.rr(0.76, 1.0), rng.rr(2.4, 4.1) * s, rng.rr(1.8, 3) * s);
      }
      el('path', { d: c, opacity: 0.9 }, crown);
      return 20 * s;
    },
    cottage: function (g, x, s, rng) {
      var w = rng.rr(16, 20) * s, h = rng.rr(9, 11) * s, roof = h * 0.9;
      el('path', {
        d: poly([[-w / 2, 0], [-w / 2, -h], [-w / 2 - 1.6 * s, -h], [0, -h - roof], [w / 2 + 1.6 * s, -h], [w / 2, -h], [w / 2, 0]], x, 0.3, rng) +
          poly([[w * 0.2, -h - roof * 0.35], [w * 0.2, -h - roof * 0.95], [w * 0.32, -h - roof * 0.95], [w * 0.32, -h - roof * 0.2]], x, 0.1, rng)
      }, g);
      el('rect', { x: f(x - w * 0.3), y: f(-h * 0.72), width: f(3.4 * s), height: f(3.4 * s), fill: LIT }, g);
      if (rng.next() < 0.72) {
        el('path', {
          d: 'M' + f(x + w * 0.26) + ' ' + f(-h - roof - 1) + 'c-2 -3 2 -5 0 -8s2 -5 1 -8',
          fill: 'none',
          stroke: 'currentColor',
          'stroke-width': 0.9,
          opacity: 0.45,
          'stroke-linecap': 'round'
        }, g);
      }
      return w + 4 * s;
    },
    mosque: function (g, x, s, rng) {
      var d = '', r = rng.rr(8.5, 11) * s, base = 7.5 * s;
      d += poly([[-r - 5.5 * s, 0], [-r - 5.5 * s, -base], [r + 5.5 * s, -base], [r + 5.5 * s, 0]], x, 0.2, rng);
      d += 'M' + f(x - r) + ' ' + f(-base) + 'a' + f(r) + ' ' + f(r * 0.95) + ' 0 0 1 ' + f(2 * r) + ' 0Z';
      d += 'M' + f(x - r - 5 * s) + ' ' + f(-base) + 'a' + f(3.4 * s) + ' ' + f(3.2 * s) + ' 0 0 1 ' + f(6.8 * s) + ' 0Z';
      d += 'M' + f(x + r - 1.8 * s) + ' ' + f(-base) + 'a' + f(3.4 * s) + ' ' + f(3.2 * s) + ' 0 0 1 ' + f(6.8 * s) + ' 0Z';
      d += poly([[-0.4 * s, -base - r * 0.95], [0.4 * s, -base - r * 0.95], [0, -base - r * 0.95 - 4.2 * s]], x, 0, rng);
      var mins = rng.next() < 0.55 ? [-1, 1] : [1];
      mins.forEach(function (side) {
        var mx = side * (r + rng.rr(8, 11) * s), mh = rng.rr(28, 36) * s;
        d += poly([[mx - 1.2 * s, 0], [mx + 1.2 * s, 0], [mx + 1 * s, -mh], [mx, -mh - 6 * s], [mx - 1 * s, -mh]], x, 0.1, rng);
        d += poly([[mx - 2.2 * s, -mh * 0.72], [mx + 2.2 * s, -mh * 0.72], [mx + 2.2 * s, -mh * 0.72 + 1.2 * s], [mx - 2.2 * s, -mh * 0.72 + 1.2 * s]], x, 0, rng);
      });
      el('path', { d: d }, g);
      return 2 * (r + 13 * s);
    },
    station: function (g, x, s, rng) {
      var w = 30 * s, h = 9 * s, d = '';
      d += poly([[-w / 2, 0], [-w / 2, -h], [-w / 2 - 0.8 * s, -h], [-w / 2 - 0.8 * s, -h - 1.4 * s], [w / 2 + 0.8 * s, -h - 1.4 * s], [w / 2 + 0.8 * s, -h], [w / 2, -h], [w / 2, 0]], x, 0.2, rng);
      d += poly([[-w * 0.4, -h - 1.4 * s], [-w * 0.4 + 0.7 * s, -h - 1.4 * s], [-w * 0.4 + 0.7 * s, -h - 11 * s], [-w * 0.4, -h - 11 * s]], x, 0, rng);
      d += poly([[-w * 0.4 - 3 * s, -h - 9 * s], [-w * 0.4 + 3.6 * s, -h - 9 * s], [-w * 0.4 + 3.6 * s, -h - 8.4 * s], [-w * 0.4 - 3 * s, -h - 8.4 * s]], x, 0, rng);
      [-w * 0.32, -w * 0.08].forEach(function (px) {
        d += poly([[px - 1.5 * s, 0], [px - 1.5 * s, -5.4 * s], [px + 1.5 * s, -5.4 * s], [px + 1.5 * s, 0]], x - 13 * s, 0.15, rng);
      });
      d += poly([[-w * 0.2 - 0.4 * s, 0], [-w * 0.2 + 0.4 * s, 0], [-w * 0.2 + 0.4 * s, -12 * s], [-w * 0.2 - 0.4 * s, -12 * s]], x - 13 * s, 0, rng);
      el('path', { d: d }, g);
      [-w * 0.44, w * 0.04].forEach(function (bx) {
        el('rect', { x: f(x - 13 * s + bx), y: f(-4 * s), width: f(1.1 * s), height: f(4 * s), fill: RED }, g);
      });
      el('circle', { cx: f(x - w * 0.3), cy: f(-h * 0.62), r: f(1.6 * s), fill: RED }, g);
      var fx = x - w * 0.1, fy = -h - 7.5 * s;
      el('path', { d: 'M' + f(fx) + ' ' + f(-h - 1.4 * s) + 'V' + f(fy - 0.5 * s), stroke: 'currentColor', 'stroke-width': 0.7, fill: 'none' }, g);
      el('rect', { x: f(fx), y: f(fy - 0.5 * s), width: f(7.5 * s), height: f(5 * s), fill: RED }, g);
      el('circle', { cx: f(fx + 2.9 * s), cy: f(fy + 2 * s), r: f(1.5 * s), fill: PAPER }, g);
      el('circle', { cx: f(fx + 3.3 * s), cy: f(fy + 2 * s), r: f(1.2 * s), fill: RED }, g);
      el('circle', { cx: f(fx + 5 * s), cy: f(fy + 2 * s), r: f(0.5 * s), fill: PAPER }, g);
      return w + 26 * s;
    },
    ferry: function (g, x, s, rng, light) {
      var d = '';
      d += poly([[-17 * s, -2 * s], [15 * s, -2 * s], [19 * s, -5.5 * s], [-19 * s, -5.5 * s]], x, 0.2, rng);
      d += poly([[-13 * s, -5.5 * s], [13 * s, -5.5 * s], [12 * s, -9.5 * s], [-12 * s, -9.5 * s]], x, 0.2, rng);
      d += poly([[-8 * s, -9.5 * s], [8 * s, -9.5 * s], [7.5 * s, -12.5 * s], [-7.5 * s, -12.5 * s]], x, 0.2, rng);
      d += poly([[1.5 * s, -12.5 * s], [4.5 * s, -12.5 * s], [4.8 * s, -17 * s], [1.2 * s, -17 * s]], x, 0.1, rng);
      el('path', { d: d }, g);
      var winFill = light === 'night' ? LIT : PAPER;
      for (var i = -10; i <= 10; i += 3.4) {
        el('rect', { x: f(x + i * s), y: f(-8.4 * s), width: f(1.6 * s), height: f(1.6 * s), fill: winFill, opacity: light === 'night' ? 0.92 : 0.6 }, g);
      }
      el('path', {
        d: 'M' + f(x - 24 * s) + ' ' + f(-0.6 * s) + 'h' + f(9 * s) + 'M' + f(x + 18 * s) + ' ' + f(-1.2 * s) + 'h' + f(7 * s),
        stroke: 'currentColor',
        'stroke-width': 0.9,
        opacity: 0.5,
        'stroke-linecap': 'round'
      }, g);
      return 48 * s;
    }
  };

  var LAND = ['pine', 'pine', 'scots', 'pine', 'scots', 'cottage', 'birch'];
  var LANDMARKS = ['mosque', 'ferry', 'station', 'cottage', 'mosque', 'ferry'];

  function gulls(g, x, y, s, rng) {
    var n = 1 + Math.floor(rng.next() * 3), d = '';
    for (var i = 0; i < n; i++) {
      var gx = x + rng.rr(-14, 14) * s, gy = y + rng.rr(-5, 5) * s, w = rng.rr(2.6, 3.6) * s;
      d += 'M' + f(gx - w) + ' ' + f(gy) + 'q' + f(w / 2) + ' ' + f(-w * 0.7) + ' ' + f(w) + ' 0q' + f(w / 2) + ' ' + f(-w * 0.7) + ' ' + f(w) + ' 0';
    }
    el('path', { d: d, fill: 'none', stroke: 'currentColor', 'stroke-width': 1, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: 0.6 }, g);
  }

  function skyline(footer, seed) {
    if (!footer) return;
    var old = footer.querySelector(':scope > .ui-horizon');
    if (old) old.remove();
    var W = footer.clientWidth;
    if (!W) return;

    var rng = makeRng(subSeed(seed, 404));
    var light = getLight();
    var narrow = W < 640, s = narrow ? 1 : 1.4, H = Math.round(64 * s);
    var svg = makeSvg('0 ' + (-H + 2) + ' ' + W + ' ' + H, {
      class: 'ui-horizon',
      width: W,
      height: H
    });
    var bg = getComputedStyle(footer).backgroundColor;
    if (bg && !/rgba\(.*,\s*0\)$|transparent/.test(bg)) svg.style.color = bg;

    var g = el('g', { fill: 'currentColor' }, svg);

    /* Dawn horizon rays behind the ridge */
    if (light === 'dawn') {
      var rayOriginX = rng.rr(0.18, 0.82) * W;
      var rayOriginY = -4 * s;
      var rayD = '';
      var rayCount = narrow ? 7 : 11;
      for (var rIdx = 0; rIdx < rayCount; rIdx++) {
        var ang = -Math.PI * 0.9 + (rIdx / (rayCount - 1)) * Math.PI * 0.8;
        var rayLen = rng.rr(34, 54) * s;
        rayD += 'M' + f(rayOriginX + Math.cos(ang) * 9 * s) + ' ' + f(rayOriginY + Math.sin(ang) * 9 * s) +
          'L' + f(rayOriginX + Math.cos(ang) * rayLen) + ' ' + f(rayOriginY + Math.sin(ang) * rayLen);
      }
      el('path', {
        class: 'ui-horizon-rays',
        d: rayD,
        fill: 'none',
        stroke: LIT,
        'stroke-width': 0.9,
        'stroke-linecap': 'round',
        opacity: 0.28
      }, g);
    }

    /* Night crescent moon + randomized faint star constellation */
    if (light === 'night') {
      var mx = rng.rr(0.55, 0.9) * W, my = -H * 0.72, mr = 5.4 * s;
      el('path', {
        d: 'M' + f(mx) + ' ' + f(my - mr) + 'A' + f(mr) + ' ' + f(mr) + ' 0 1 0 ' + f(mx) + ' ' + f(my + mr) +
          'A' + f(mr * 0.7) + ' ' + f(mr) + ' 0 1 1 ' + f(mx) + ' ' + f(my - mr) + 'Z',
        fill: LIT,
        transform: 'rotate(-24 ' + f(mx) + ' ' + f(my) + ')'
      }, g);

      var starsG = el('g', { class: 'ui-horizon-stars' }, g);
      var starCount = narrow ? 6 : rng.ri(8, 12);
      var starPts = [];
      for (var st = 0; st < starCount; st++) {
        var sx = rng.rr(0.08, 0.92) * W;
        var sy = -H * rng.rr(0.45, 0.88);
        if (Math.hypot(sx - mx, sy - my) < 16 * s) continue;
        starPts.push([sx, sy]);
        el('circle', {
          cx: f(sx),
          cy: f(sy),
          r: f(rng.rr(0.7, 1.35)),
          fill: FOG,
          opacity: f(rng.rr(0.35, 0.72))
        }, starsG);
      }
      /* Connect 3-4 nearby stars into a delicate constellation */
      if (starPts.length >= 4) {
        starPts.sort(function (a, b) { return a[0] - b[0]; });
        var startIdx = rng.ri(0, Math.max(0, starPts.length - 4));
        var constD = 'M' + f(starPts[startIdx][0]) + ' ' + f(starPts[startIdx][1]);
        for (var cIdx = 1; cIdx <= 3 && startIdx + cIdx < starPts.length; cIdx++) {
          if (Math.abs(starPts[startIdx + cIdx][0] - starPts[startIdx + cIdx - 1][0]) < W * 0.25) {
            constD += 'L' + f(starPts[startIdx + cIdx][0]) + ' ' + f(starPts[startIdx + cIdx][1]);
          }
        }
        el('path', {
          d: constD,
          fill: 'none',
          stroke: FOG,
          'stroke-width': 0.55,
          opacity: 0.26
        }, starsG);
      }
    }

    /* Uneven ground ridge */
    var ground = 'M0 2', gx = 0;
    while (gx < W) {
      var step = rng.rr(60, 160);
      gx = Math.min(W, gx + step);
      ground += 'Q' + f(gx - step / 2) + ' ' + f(rng.rr(-4, 0.5)) + ' ' + f(gx) + ' ' + f(rng.rr(-1.2, 0.6));
    }
    ground += 'L' + W + ' 2Z';
    el('path', { d: ground }, g);

    /* Landmarks + tree/cottage clusters */
    var marks = narrow
      ? [rng.rr(0.24, 0.76) * W]
      : (rng.next() < 0.68 ? [rng.rr(0.14, 0.4) * W, rng.rr(0.6, 0.88) * W] : [rng.rr(0.3, 0.8) * W]);
    var kinds = LANDMARKS.slice(), clear = [];
    marks.forEach(function (pos) {
      var kind = kinds.splice(Math.floor(rng.next() * kinds.length), 1)[0];
      kinds = kinds.filter(function (k) { return k !== kind; });
      var half = PIECES[kind](g, pos, s, rng, light) / 2;
      clear.push([pos - half - 8 * s, pos + half + 8 * s]);
    });

    var x = rng.rr(6, 40), birches = 0;
    while (x < W - 10) {
      var hit = clear.filter(function (c) { return x > c[0] - 10 * s && x < c[1]; })[0];
      if (hit) { x = hit[1] + rng.rr(4, 20) * s; continue; }
      if (rng.next() < 0.18) { x += rng.rr(40, 125) * s; continue; }
      var n = 2 + Math.floor(rng.next() * 4);
      for (var i = 0; i < n && x < W - 10; i++) {
        if (clear.some(function (c) { return x > c[0] - 10 * s && x < c[1]; })) break;
        var treeKind = rng.pick(LAND);
        if (treeKind === 'birch' && birches++ >= 2) treeKind = 'pine';
        PIECES[treeKind](g, x, s * rng.rr(0.8, 1.14), rng, light);
        x += rng.rr(9, 20) * s;
      }
      x += rng.rr(10, 32) * s;
    }

    for (var k = 0; k < 1 + Math.floor(rng.next() * 2); k++) {
      gulls(g, rng.rr(0.1, 0.9) * W, -H * rng.rr(0.58, 0.78), s, rng);
    }

    footer.insertBefore(svg, footer.firstChild);
  }

  /* ---------- Gentle Seasonal Drifters (strictly capped at 4) ---------- */
  var busy = false, shown = 0, MAX_DRIFTERS = 4;

  function leafSvg() {
    var svg = makeSvg('-8 -5 16 10', { width: 18, height: 12 });
    el('path', { d: 'M-6.5 0C-3 -4.4 3.4 -4.2 6.6 0 3.4 4.2 -3 4.4 -6.5 0Z', fill: LIT, stroke: 'currentColor', 'stroke-width': 1.1, 'stroke-linejoin': 'round' }, svg);
    el('path', { d: 'M-6.5 0H5', stroke: 'currentColor', 'stroke-width': 0.75, opacity: 0.55, 'stroke-linecap': 'round' }, svg);
    return svg;
  }

  function gullSvg() {
    var svg = makeSvg('-12 -6 24 10', { width: 30, height: 12 });
    el('path', { d: 'M-11 -1Q-6 -6 0 0Q6 -6 11 -1', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, svg);
    return svg;
  }

  function flakeSvg() {
    var svg = makeSvg('-5 -5 10 10', { width: 9, height: 9 });
    el('path', { d: 'M0 -4V4M-3.5 -2 3.5 2M-3.5 2 3.5 -2', stroke: FOG, 'stroke-width': 1.1, 'stroke-linecap': 'round' }, svg);
    return svg;
  }

  function launchDrifter(node, frames, ms, done) {
    node.setAttribute('class', 'ui-drifter');
    node.setAttribute('aria-hidden', 'true');
    document.body.appendChild(node);
    var a = node.animate(frames, { duration: ms, easing: 'linear', fill: 'forwards' });
    a.onfinish = a.oncancel = function () { node.remove(); if (done) done(); };
  }

  function drifterMargin() {
    var vw = window.innerWidth;
    var main = document.querySelector('.ui-main .ui-section') || document.querySelector('main');
    var rect = main ? main.getBoundingClientRect() : { left: vw * 0.1, right: vw * 0.9 };
    var left = Math.max(8, rect.left), right = Math.max(8, vw - rect.right);
    if (left > 70 || right > 70) {
      return Math.random() < 0.5 && left > 70
        ? 12 + Math.random() * (left - 36)
        : vw - (12 + Math.random() * Math.max(12, right - 36));
    }
    return (0.05 + Math.random() * 0.9) * vw;
  }

  function drift() {
    if (busy || document.hidden || shown >= MAX_DRIFTERS) return;
    busy = true;
    shown++;
    var vh = window.innerHeight, vw = window.innerWidth;
    var kinds = ['gull'];
    if (autumn || month === 3 || month === 4) kinds.push('leaf', 'leaf');
    else kinds.push('leaf');
    if (winter || month === 10) kinds.push('snow');
    var kind = kinds[Math.floor(Math.random() * kinds.length)];
    var end = function () { busy = false; };

    if (kind === 'leaf') {
      var x0 = drifterMargin();
      var sway = (30 + Math.random() * 40) * (Math.random() < 0.5 ? -1 : 1);
      var frames = [];
      for (var i = 0; i <= 8; i++) {
        var p = i / 8;
        frames.push({
          transform: 'translate(' + f(x0 + Math.sin(p * Math.PI * 2.2) * sway) + 'px,' + f(-30 + p * (vh + 60)) + 'px) rotate(' + f(Math.sin(p * 9) * 70 + p * 140) + 'deg)',
          opacity: p < 0.06 ? p / 0.06 : (p > 0.9 ? (1 - p) / 0.1 : 1)
        });
      }
      launchDrifter(leafSvg(), frames, 11000 + Math.random() * 5000, end);
    } else if (kind === 'gull') {
      var ltr = Math.random() < 0.5, y = (0.12 + Math.random() * 0.22) * vh;
      var sx = ltr ? -40 : vw + 40, ex = ltr ? vw + 40 : -40;
      launchDrifter(gullSvg(), [
        { transform: 'translate(' + sx + 'px,' + f(y) + 'px) scale(' + (ltr ? 1 : -1) + ',1)', opacity: 0 },
        { transform: 'translate(' + f(sx + (ex - sx) * 0.3) + 'px,' + f(y - 18) + 'px) scale(' + (ltr ? 1 : -1) + ',0.7)', opacity: 0.55, offset: 0.3 },
        { transform: 'translate(' + f(sx + (ex - sx) * 0.65) + 'px,' + f(y + 6) + 'px) scale(' + (ltr ? 1 : -1) + ',1)', opacity: 0.55, offset: 0.65 },
        { transform: 'translate(' + ex + 'px,' + f(y - 10) + 'px) scale(' + (ltr ? 1 : -1) + ',0.8)', opacity: 0 }
      ], 14000 + Math.random() * 6000, end);
    } else {
      var left = 0, n = 5 + Math.floor(Math.random() * 4);
      for (var k = 0; k < n; k++) {
        (function (idx) {
          var fx = drifterMargin(), dx = -60 + Math.random() * 80, dur = 9000 + Math.random() * 5000;
          setTimeout(function () {
            left++;
            launchDrifter(flakeSvg(), [
              { transform: 'translate(' + f(fx) + 'px,-20px) rotate(0deg)', opacity: 0 },
              { transform: 'translate(' + f(fx + dx * 0.5) + 'px,' + f(vh * 0.5) + 'px) rotate(90deg)', opacity: 0.78, offset: 0.5 },
              { transform: 'translate(' + f(fx + dx) + 'px,' + f(vh + 20) + 'px) rotate(180deg)', opacity: 0 }
            ], dur, function () { if (--left === 0) end(); });
          }, idx * (500 + Math.random() * 900));
        })(k);
      }
    }
  }

  function scheduleDrifters(first) {
    if (shown >= MAX_DRIFTERS) return;
    setTimeout(function () {
      drift();
      scheduleDrifters(false);
    }, first ? (7000 + Math.random() * 9000) : (28000 + Math.random() * 32000));
  }

  /* ---------- Orchestration & Interactive Shuffle ---------- */
  var currentSeed = freshSeed();
  var currentPlateIdx = Math.floor(mulberry32(currentSeed)() * PLATES.length);
  var shuffling = false;

  function findPlateHost() {
    return document.querySelector('.ui-scene-band + .ui-section') ||
      document.querySelector('.ui-masthead') ||
      document.querySelector('.ui-main > .ui-section:first-of-type');
  }

  function updatePlateLabels(plateIdx) {
    var label = PLATES[plateIdx].label;
    var nodes = document.querySelectorAll('[data-atelier-plate]');
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].textContent = label;
    }
  }

  function renderAll(seed, plateIdx) {
    var host = findPlateHost();
    if (host) renderHostDecor(host, plateIdx, seed);
    renderDividers(plateIdx, seed);
    var footer = document.querySelector('.ui-footer');
    if (footer) skyline(footer, seed);
    updatePlateLabels(plateIdx);
  }

  function setShufflingState(on) {
    var els = document.querySelectorAll('.ui-atelier-watermark, .ui-atelier-reg, .ui-atelier-rule, .ui-horizon');
    for (var i = 0; i < els.length; i++) {
      if (on) els[i].classList.add('is-shuffling');
      else els[i].classList.remove('is-shuffling');
    }
  }

  function shuffleAtelier() {
    if (shuffling) return;
    var nextSeed = freshSeed();
    var nextIdx = Math.floor(mulberry32(nextSeed)() * PLATES.length);
    if (nextIdx === currentPlateIdx) {
      nextSeed = (nextSeed + 0x9E3779B9) >>> 0;
      nextIdx = (nextIdx + 1 + Math.floor(mulberry32(nextSeed)() * (PLATES.length - 1))) % PLATES.length;
    }
    currentSeed = nextSeed;
    currentPlateIdx = nextIdx;

    if (reduceMotion || liteMode) {
      renderAll(currentSeed, currentPlateIdx);
      return;
    }

    shuffling = true;
    setShufflingState(true);
    setTimeout(function () {
      renderAll(currentSeed, currentPlateIdx);
      requestAnimationFrame(function () {
        setShufflingState(false);
        shuffling = false;
      });
    }, 180);
  }

  function init() {
    renderAll(currentSeed, currentPlateIdx);

    var footer = document.querySelector('.ui-footer');
    if (footer) {
      var lastW = footer.clientWidth, resizeTimer = 0;
      window.addEventListener('resize', function () {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(function () {
          if (Math.abs(footer.clientWidth - lastW) > 40) {
            lastW = footer.clientWidth;
            skyline(footer, currentSeed);
          }
        }, 250);
      });
    }

    document.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('[data-atelier-shuffle]') : null;
      if (btn) {
        e.preventDefault();
        shuffleAtelier();
      }
    });

    if (window.MutationObserver && footer) {
      var mo = new MutationObserver(function (muts) {
        for (var i = 0; i < muts.length; i++) {
          if (muts[i].attributeName === 'data-light') {
            skyline(footer, currentSeed);
            break;
          }
        }
      });
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-light'] });
    }

    if (!reduceMotion && !liteMode && 'animate' in Element.prototype) {
      scheduleDrifters(true);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
