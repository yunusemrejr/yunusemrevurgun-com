(() => {
  'use strict';
  const doc = document;
  const NS = 'http://www.w3.org/2000/svg';
  const round = (n) => Math.round(n * 10) / 10;

  function freshSeed() {
    return window.crypto?.getRandomValues
      ? window.crypto.getRandomValues(new Uint32Array(1))[0]
      : (Math.random() * 0x100000000) >>> 0;
  }

  function mulberry32(seed) {
    return () => {
      seed = (seed + 0x6D2B79F5) >>> 0;
      let r = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  function element(tag, attrs, parent) {
    const el = doc.createElementNS(NS, tag);
    for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
    if (parent) parent.append(el);
    return el;
  }

  function drawing(name, w, h, mode = '') {
    return element('svg', { class: name, viewBox: `0 0 ${w} ${h}`, width: w, height: h,
      'aria-hidden': 'true', focusable: 'false', 'data-sk-draw': mode,
      fill: 'none', stroke: 'var(--sk-graphite)', 'stroke-width': 1.35,
      'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  }

  function pen(parent, random) {
    const p = (d, tone = '') => element('path', tone ? { d, class: `sk-ink-${tone}` } : { d }, parent);
    const between = (min, max) => min + random() * (max - min);
    const line = (x, y, a, b, tone = '') => {
      const qx = round((x + a) / 2 + between(-.9, .9));
      const qy = round((y + b) / 2 + between(-1.25, 1.25));
      return p(`M${round(x)} ${round(y)}Q${qx} ${qy} ${round(a)} ${round(b)}`, tone);
    };
    return { p, line, between };
  }

  function panorama(random, redraw) {
    const svg = drawing('sk-panorama', 1120, 228, redraw ? 'time' : '');
    const { p, line, between } = pen(svg, random);

    // Bosphorus bridge recedes behind the harbour, from the nearer west pylon to the Asian bank.
    p('M661 135Q820 132 1018 121L1100 118M667 138Q880 133 1102 121', 'far');
    p('M721 145L724 69 730 68 732 144M739 145L741 70 746 71 748 144M725 85L746 84M725 105L747 104M726 127L747 125M996 132L997 76 1002 76 1005 131M1008 131L1008 76 1012 77 1015 131M998 91L1012 91M998 108L1014 108', 'far');
    p('M655 130Q695 115 729 70Q851 177 1003 77Q1054 110 1104 117M675 130Q709 112 741 72Q873 173 1011 77Q1054 106 1104 114', 'far');
    for (let x = 755; x <= 988; x += 15) {
      const t = (x - 729) / 274;
      line(x, 70 * (1 - t) + 77 * t + 216 * t * (1 - t), x, 134 - (x - 730) * .047, 'far');
    }
    p('M812 148Q845 139 876 147L917 150Q957 151 976 147M1021 135Q1050 130 1069 137L1109 140', 'far');

    // The Galata ridge and its closely stacked street roofs.
    p('M18 156Q38 151 52 151L65 148Q122 151 143 141L167 139M225 135Q247 129 271 136L296 139Q318 138 343 148L375 153', 'soft');
    const houses = [[35,153,24,15],[54,151,25,21],[76,148,27,25],[101,147,31,17],[130,144,20,24],
      [146,144,24,31],[227,137,20,20],[246,137,24,26],[268,140,20,16],[286,143,30,22],[313,147,21,16],[331,150,25,12],
      [563,158,23,15],[584,157,25,20],[610,156,25,14],[629,155,27,20],[656,155,21,12]];
    houses.forEach(([x, y, w, h], i) => {
      const e = round(y - h + between(-2.1, 2.1));
      const cap = round(e - between(4, 8));
      p(`M${x} ${y}L${x + 1} ${e}L${round(x + w * .43)} ${cap} ${x + w} ${e - 1} ${x + w - 1} ${y - 1}M${x - 2} ${e + 1}L${x + w + 1} ${e - 1}`, 'soft');
      for (let k = 6; k < w - 3; k += 7) {
        const j = between(-.9, .9);
        line(x + k, e + 5 + j, x + k, e + 9 + j, 'soft');
        if (i % 3 !== 1) line(x + k + 1, e + 12 + j, x + k + 1, e + 15 + j, 'far');
      }
    });
    const galata = element('g', { transform: `translate(${round(between(-2, 2))} 0)` }, svg);
    const tower = pen(galata, random);
    tower.p('M173 138L174 89Q194 94 216 88L218 135M169 87Q193 93 221 86L218 90Q195 97 173 91ZM175 85L176 73Q196 76 215 71L216 85M171 73Q195 78 220 72M172 70Q189 49 195 25Q201 50 219 70Q194 77 172 70ZM195 25L196 15');
    tower.p('M179 80l4 1m4 0 4 .5m4-1 4 .2m4-1 4-.5m4-1 3-.4M178 103Q194 108 215 101M176 120Q197 124 216 117M184 118V111q3-5 6 0v8m7-1v-8q3-5 6 0v8m6-2v-8q2-4 5-1v7', 'soft');
    for (let i = 0; i < 8; i++) {
      const y = 96 + i * 4.8;
      tower.line(206, y + 3, 216, y - 1, 'soft');
      if (i < 6) tower.line(207 + i * 1.7, 53 + i * 2.7, 213 + i * .7, 57 + i * 2.8, 'far');
    }

    // The old city's domes sit on drums and descend through half-domes to the quay.
    p('M376 154L376 142Q394 120 411 136M403 151L404 129Q419 105 440 123M426 130L427 108Q436 75 473 68Q509 75 521 104L521 124M431 104Q472 109 519 103M472 68L473 58M505 132Q526 106 547 130L550 152M536 142Q555 128 570 144L571 156M395 151L395 155Q484 161 554 156M434 124Q465 128 501 124M435 112Q468 116 513 111');
    p('M472 69Q451 79 444 103M473 69Q488 79 493 105M474 70Q503 82 511 104M421 126Q422 117 426 115M515 127Q529 121 540 127M445 126v-9q3-4 6 0v10m10 0v-9q3-5 6 0v9m11 0v-9q3-5 6 0v8m10 0v-9q3-5 6 0v8M405 143h25m73 2h39m-123 5v-9q4-4 8 0v10m92 1v-9q4-5 7 0v9', 'soft');
    for (const [x, y, base] of [[389,61,154],[415,43,123],[539,46,120],[559,67,148]]) {
      const j = round(x + between(-.9, .9));
      p(`M${j - 2.7} ${base}L${j - 2} ${y + 12}L${j} ${y} ${j + 2.3} ${y + 12} ${j + 3.1} ${base}M${j} ${y}v-5`);
      for (const h of [y + 25, y + 49].filter((n) => n < base - 8)) {
        p(`M${j - 4.4} ${h}q4.6 2.3 9.1 -.2l-2 3.2q-2.6 1.6-5.7 0Z`, 'soft');
      }
    }
    for (let i = 0; i < 11; i++) {
      const a = .15 + i * .09, x = 473 + Math.cos(a) * 47, y = 106 - Math.sin(a) * 37;
      line(x - 8 + between(-1, 1), y + 8, x - .5, y + 1, 'far');
      if (i % 2) line(x - 15, y + 12, x - 8, y + 5, 'far');
    }
    for (let y = 128; y < 152; y += 3.6) line(500 + between(0, 3), y + 5, 507, y, 'far');
    for (const [x, y, base] of [[389,61,154],[415,43,123],[539,46,120],[559,67,148]]) for (let h = y + 14; h < base - 6; h += 6) line(x + 1.2, h, x + 1.2, h + 3.5, 'far');
    p('M16 162Q164 160 229 151Q272 149 332 156Q384 163 454 163Q578 165 688 156M34 166Q122 165 153 163M171 159L224 156M248 155L288 156M344 162L400 166M551 168Q625 166 664 161', 'soft');
    for (let i = 0; i < 24; i++) {
      const x = between(24, 675), y = x > 320 ? between(159, 164) : between(155, 161);
      line(x, y + 3, x + between(4, 9), y - 1, 'far');
    }

    const ferry = element('g', { transform: `translate(${round(between(-15, 15))} ${round(between(-2, 2))})` }, svg);
    const boat = pen(ferry, random);
    boat.p('M700 181Q744 184 809 179L833 173Q825 190 813 194Q751 200 718 193Q708 191 700 181ZM707 184Q752 189 825 180M716 181L717 169Q741 168 753 164L805 163 813 179M724 167L729 157 752 154 792 153 799 162M738 156L743 149 775 147 784 153M754 148L756 136 764 135 765 148M754 137L765 136M775 147L777 128M778 129l11 4-11 2');
    boat.p('M727 170v6h9v-7m4 0v7l8-.5v-7m4 0v7h8v-7m4-.4v7l8-.5v-7m4-.2v7l8-.5v-7m4-.1v7l8-.5v-7M747 156l-.3 5 9-.8v-5m5-.3v5l9-.3v-5m6-.4v5l9-.4v-5M803 170l5 7m3 7 9-3', 'soft');
    for (let i = 0; i < 13; i++) boat.line(725 + i * 6, 193 - Math.max(0, i - 8) * .8, 732 + i * 6, 189 - i * .13, 'soft');

    // Short broken water marks leave the paper to carry most of the foreground.
    for (let i = 0; i < 41; i++) {
      const x = between(24, 1080), y = between(174, 223), w = between(7, 36);
      if (x < 845 && x + w > 684 && y < 201) continue;
      line(x, y, Math.min(x + w, 1110), y + between(-1.5, 1.5), i % 4 === 1 ? 'soft' : 'far');
    }
    boat.p('M689 193Q663 195 644 193M702 199Q669 204 628 201M725 202Q755 206 782 201M711 208Q742 210 760 206M813 201Q835 197 860 198', 'soft');
    for (const [cx, cy, width] of [[320,63,14],[349,47,11],[618,88,14],[857,47,12],[893,64,9]]) {
      const x = round(cx + between(-8, 8)), y = round(cy + between(-5, 5));
      p(`M${x - width} ${y - 4}q${width * .53} -1 ${width} 5q${width * .46} -6 ${width + 2} -7`, 'soft');
    }
    return svg;
  }

  const doodles = {
    home: ['M26 84q21-5 47-1l3 6q-23 5-53 0ZM45 83L59 53 46 28M52 82l14-29-13-24M36 26q-3-12 9-15 11-2 17 9L43 41 28 35ZM28 35q9 7 15 6M39 43l-8 11m16-9-1 12m-15-17-10 6'],
    about: ['M18 67L70 19l14 15-52 49-16 5ZM66 23l14 15M18 67l14 16m-13-2 4 4m5-15 47-44M16 28l58 47-10 13L6 41ZM17 34l-5 6m12 0-4 5m11 1-5 6m12 0-4 5m11 1-5 6m12 0-4 5m11 1-5 6m12 0-4 5'],
    contact: ['M15 47L87 17 70 76 49 60 37 73 35 57ZM35 57l52-40-38 43m-12 13 2-18M30 75q-19 11-17-2 2-7 11-4 10 4-6 14-7 4-13 1'],
    journal: ['M17 78l17-44 29-18 18 19-20 30-44 13 27-27m-10-17q15 5 27 31m-3-50 8-9 24 23-9 8M43 48q5-6 10-1 4 6-2 10-7 2-8-4ZM16 79Q9 82 12 87t17 1'],
    travel: ['M49 9l8 33 32 10-31 8-9 32-9-32-30-8 30-10ZM49 9v42H10m39 0v41m0-41 40 1M30 34l-5-8 10 4m28 1 10-6-4 11m-5 31 10 9-11-4m-27-4-11 10 5-11M49 20q30 1 32 31-1 30-32 31Q19 82 18 52 19 21 49 20Z'],
    gallery: ['M11 35l19-1 7-10h27l6 10 18 1-1 44-76 1ZM12 45l17-.1m43 0h15m-74 26h15m45-.3h13M52 40q20 0 21 18 0 20-20 20-20 0-21-19 0-18 20-19ZM52 47q13 0 14 12-1 13-13 13-13-1-14-12 0-12 13-13ZM19 37v-7h10v4m46 14h7v5h-7Z'],
    music: ['M10 27q37-3 78 0l.5 51q-40 3-78 .1ZM16 35q32-2 65-.4l.5 28q-34 2-65 0ZM31 44l39-.5q7 2 7 8-1 7-7 7l-39 .7q-8-1-8-7 0-7 8-8ZM35 48q5 0 5 4t-5 4-5-4 5-4Zm31 0q5 0 5 4t-5 4-5-4 5-4ZM23 76l8-9 36-1 7 10m-32-4 15-.5'],
    portfolio: ['M13 80L84 14l-4 67ZM30 72l42-39-2 39ZM22 74l5 4m2-10 5 4m2-11 5 5m3-12 5 5m3-13 5 5m3-13 5 5m3-13 5 5m3-13 5 4'],
    papers: ['M32 18q-12-8-15 10L13 68q-2 12-10 7M41 23l-.5 55 51-.6m-51-54-3 6m3-6 4 6m47 48-6-3m6 3-6 4M45 67q10 0 16-11t23-23m-27 44v-6m9 6v-6m10 6v-6m-35-17h5m-5-12h5'],
    fallback: ['M52 21L29 54q-8 14 2 20 9 5 17-4l28-39q9-15-2-22-10-6-18 5L27 56q-12 18 1 26 13 7 24-7l23-33M59 70q14 4 22-5 9-10 3-17m0 0-4 8m4-8 7 4']
  };

  function marginDoodle(random, sheet, redraw) {
    const svg = drawing('sk-margin-doodle', 100, 100, redraw ? 'time' : '');
    const group = element('g', { transform: `rotate(${round((random() - .5) * 12)} 50 50)` }, svg);
    const { p } = pen(group, random);
    const key = sheet === 'blog' || sheet === 'updates' ? 'journal' : sheet;
    for (const d of Object.hasOwn(doodles, key) ? doodles[key] : doodles.fallback) p(d);
    return svg;
  }

  function divider(random, kind, redraw) {
    const svg = drawing('sk-divider', 240, 20, redraw ? 'time' : '');
    const { p, line, between } = pen(svg, random);
    if (kind === 0) {
      const y = round(between(7, 12));
      p(`M17 11C49 9 74 ${y} 103 10S153 13 176 9 210 8 224 10`);
      p('M53 13q42-3 78 0t53-1', 'far');
    } else if (kind === 1) {
      p(`M32 12q48-4 72-1c33 7 30-11 20-8-10 3 4 12 23 10l59 ${round(between(-4, 1))}m-9-4 9 4-8 5`);
    } else {
      line(23, 10, 81, 11, 'far');
      for (let x = 99; x <= 142; x += 14) {
        const y = between(8, 11);
        line(x - 3, y - 3, x + 3, y + 3);
        line(x + 3, y - 3, x - 3, y + 3);
      }
      line(155, 11, 216, 9, 'far');
    }
    return svg;
  }

  const edge = (el, side) => {
    const st = getComputedStyle(el);
    return parseFloat(st[`border${side}Width`]) > 0 && st[`border${side}Style`] !== 'none';
  };
  /* a divider never sits beside a rule the page already draws */
  function ruled(host) {
    const prev = host.previousElementSibling;
    if (prev?.matches('hr') || edge(host, 'Top') || (prev && edge(prev, 'Bottom'))) return true;
    const head = host.firstElementChild, tail = prev?.lastElementChild;
    return !!((head && edge(head, 'Top')) || (tail && edge(tail, 'Bottom')) || (prev && getComputedStyle(prev, '::after').content !== 'none'));
  }

  /* the free paper to the right of the host's content, measured so the doodle never meets text */
  function freeRoom(host) {
    const box = host.getBoundingClientRect(), st = getComputedStyle(host);
    const boxed = edge(host, 'Right') || st.backgroundColor !== 'rgba(0, 0, 0, 0)' || st.backgroundImage !== 'none';
    let right = boxed ? box.right : box.left;
    if (!boxed) {
      for (const el of host.querySelectorAll('*')) {
        if (el.closest('.sk-margin-doodle')) continue;
        const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim());
        if (!own && !el.matches('img, picture, video, canvas, svg, button, input, textarea, iframe')) continue;
        const r = el.getBoundingClientRect();
        if (r.width && r.height) right = Math.max(right, r.right);
      }
    }
    return { right, room: Math.min(100, innerWidth - 28 - right), top: box.top };
  }

  function init() {
    const footer = doc.querySelector('.ui-footer');
    if (!footer) return;
    const main = doc.querySelector('main');
    const sections = main ? [...main.children].filter((el) => el.matches('section, .ui-section')) : [];
    const marginHost = main?.querySelector('.sk-intro, .ui-scene-band + .ui-section') || sections[0];
    const sheet = doc.documentElement.dataset.sheet;
    const desktop = matchMedia('(min-width: 1200px)');
    let seed = freshSeed();
    let margin = null, skyline = null, rules = [], redrawn = false;

    function dividerHosts() {
      const hosts = [];
      for (let i = 1; i < sections.length && hosts.length < 2; i += 1) {
        const prev = sections[i - 1];
        if (sections[i] === marginHost || ruled(sections[i]) || rules.includes(prev?.previousElementSibling)) continue;
        if (hosts.length && sections.indexOf(hosts[0]) + 2 > i) continue;
        hosts.push(sections[i]);
      }
      return hosts;
    }

    function placeMargin() {
      if (!margin) return;
      const { right, room, top } = freeRoom(marginHost);
      const ok = desktop.matches && room >= 56;
      margin.style.display = ok ? 'block' : 'none';
      if (!ok) return;
      const box = marginHost.getBoundingClientRect();
      margin.style.width = Math.round(room) + 'px';
      margin.style.left = Math.round(right - box.left + 12) + 'px';
      const band = marginHost.previousElementSibling?.matches('.ui-scene-band') ? marginHost.previousElementSibling : null;
      margin.style.top = Math.round(band ? Math.max(20, band.getBoundingClientRect().bottom - box.top + 12) : 20) + 'px';
    }

    function renderMargin() {
      margin?.remove();
      margin = null;
      if (!marginHost || !desktop.matches) return;
      margin = marginDoodle(mulberry32(seed ^ 0x243F6A88), sheet, redrawn);
      marginHost.classList.add('ui-sk-margin');
      marginHost.append(margin);
      placeMargin();
      window.YE_SKETCH?.scan(marginHost);
    }

    function render() {
      const next = panorama(mulberry32(seed), redrawn);
      if (skyline) skyline.replaceWith(next); else footer.prepend(next);
      skyline = next;
      window.YE_SKETCH?.scan(footer);
      rules.forEach((r) => r.remove());
      const choice = Math.floor(mulberry32(seed ^ 0xB7E15162)() * 3);
      rules = dividerHosts().map((host, slot) => {
        const rule = divider(mulberry32(seed ^ (0x46CFB381 + slot)), (choice + slot) % 3, redrawn);
        host.before(rule);
        return rule;
      });
      if (rules.length) window.YE_SKETCH?.scan(main);
      renderMargin();
    }

    render();
    let timer = 0;
    addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(() => (margin || !desktop.matches ? placeMargin() : renderMargin()), 200); });
    doc.fonts?.ready.then(placeMargin);
    footer.querySelector('[data-atelier-shuffle]')?.addEventListener('click', () => {
      const next = freshSeed();
      seed = next === seed ? (seed + 1) >>> 0 : next;
      redrawn = true;
      render();
    });
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
