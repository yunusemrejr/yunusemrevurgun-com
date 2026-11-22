/* study: the owner's desk at seated height, facing a wide window onto pines and one autumn birch.
   An ink-look family for ink.js. Register on import; scenes.js loads this module only when the scene is mounted.
   Unit: 1 = 10 cm. Floor y = 0, back wall face z = -4, desk top y = 7.4, camera at z = 36, eye y = 13.2. */
/* the ink kit: scenes.js puts the module on globalThis.YE_INK before it imports a family, so a versioned
   ink.js URL and this file share one instance */
const {
  THREE, TAU, rng, v3, css, canvas, Kit, Atlas, G, cylGeo, skyMesh, art, tint, tintHex, rbox,
  leafGeo, rainPlane, RAIN_GLASS, RAIN_FALL, smokeMesh, inkMats, patchMesh, wire, GRADIENT_SKY, register, conifer
} = globalThis.YE_INK;

const PI = Math.PI;

/* ---------- palettes ---------- */
const STUDY = {
  dawn: {
    ink: 0x1c2033, clear: 0x2b3452, fog: 0x4e5470, fogNear: 150, fogFar: 480,
    light: 0xffdcb6, shade: 0x5c6890, lightDir: [-0.35, 0.6, 0.3], glow: 1, rust: 0,
    skyTop: 0x243872, skyMid: 0x6d79ac, skyHor: 0xf0a674,
    plaster: 0xd9ddcd, plaster2: 0xe8eadb, wainscot: 0x3c5a44, wainscot2: 0x2f4a36, trim: 0xd8d4bd,
    oak: 0x9a6f42, oakHi: 0xb48754, oakLo: 0x6e4c2e, floor: 0x9a7a52,
    beige: 0xcfc2a2, beige2: 0xded2b6, birch: 0xd8a44a, pine: 0x22382a,
    lamp: 1, screen: 0.85, dust: 0.45, rain: 0, warmGlass: 'rgba(255,196,140,.16)',
    grade: { paper: 0xf2e6cc, grain: 0.05, vig: 0.55, inkK: 1.3 }
  },
  day: {
    ink: 0x2a2c24, clear: 0x7d94a0, fog: 0xb4c0be, fogNear: 95, fogFar: 300,
    light: 0xf4f6e6, shade: 0x8fa4a2, lightDir: [-0.42, 0.68, 0.14], glow: 0.16, rust: 0,
    skyTop: 0x5f7f96, skyMid: 0xa6babf, skyHor: 0xd8ddd2,
    plaster: 0xe4e6da, plaster2: 0xf0f1e6, wainscot: 0x3a5742, wainscot2: 0x2f4a36, trim: 0xe2dfca,
    oak: 0xa5784a, oakHi: 0xbc8e5c, oakLo: 0x7a5634, floor: 0xa08058,
    beige: 0xd6c9aa, beige2: 0xe4d8bc, birch: 0xe0a63c, pine: 0x223a2c,
    lamp: 0.12, screen: 1, dust: 1, rain: 0, warmGlass: 'rgba(236,242,224,.2)',
    grade: { paper: 0xf4ecd8, grain: 0.05, vig: 0.5, inkK: 1.3 }
  },
  night: {
    ink: 0x121420, clear: 0x0e1630, fog: 0x1a2344, fogNear: 150, fogFar: 480,
    light: 0x8a94a6, shade: 0x222c44, lightDir: [0.86, 0.3, 0.05], glow: 1, rust: 0,
    skyTop: 0x081028, skyMid: 0x142246, skyHor: 0x2c3e64,
    plaster: 0x2e3b58, plaster2: 0x36445f, wainscot: 0x1e2a38, wainscot2: 0x18222e, trim: 0x3c4a66,
    oak: 0x4a3f3a, oakHi: 0x584a44, oakLo: 0x2e2928, floor: 0x38343a,
    beige: 0xa89c8c, beige2: 0xb8ab98, birch: 0xc89434, pine: 0x1a2c2a,
    lamp: 1, screen: 1, dust: 0.18, rain: 1, warmGlass: 'rgba(120,170,220,.1)',
    grade: { paper: 0xe8dcc4, grain: 0.055, vig: 0.62, inkK: 1.25 }
  }
};

/* a textured plane: same as the engine's internal `flat` */
const flat = (K, rect, p, s, o = {}) => K.add(G.plane, { p, s: [s[0], s[1], 1], r: o.r, tex: rect, ink: 0, edge: false, mottle: 0, glow: o.glow, flick: o.flick });

/* a pine seen from inside: a dark trunk and a ragged stack of tiers, faintly outlined so it reads at a distance */
function pine(K, x, z, h, col, seed) {
  const r = rng(seed);
  K.cyl(h * 0.025, h * 0.015, h * 0.42, [x, h * 0.21, z], { color: 0x2a211c, ink: 0.35, edge: false }, 6);
  K.add(new THREE.ConeGeometry(h * 0.27, h * 0.86, 7), { p: [x, h * 0.51, z], color: tint(col, 0.74), ink: 0.5, edge: false, mottle: 1 });
  const tiers = 10;
  for (let i = 0; i < tiers; i++) {
    const f = i / (tiers - 1), rr = (1 - f * 0.86) * h * 0.235 * (0.86 + r() * 0.24);
    const ch = h * (0.23 - f * 0.06), y = h * 0.115 + f * h * 0.745;
    K.add(new THREE.ConeGeometry(rr, ch, 8), {
      p: [x + (r() - 0.5) * h * 0.035, y + ch * 0.42, z + (r() - 0.5) * h * 0.035],
      s: [0.92 + r() * 0.22, 1, 0.92 + r() * 0.22], r: [0, r() * TAU, 0],
      color: tint(col, 0.9 + r() * 0.26), ink: 0.28, edge: false, mottle: 1
    });
  }
}

/* a birch gone gold: white trunk with dark scars, forked limbs, a loose crown of gold clusters that sway */
function birch(K, x, z, h, gold, seed) {
  const r = rng(seed);
  K.limb([x, 0, z], [x + 0.2, h * 0.62, z - 0.1], h * 0.022, h * 0.014, { color: 0xe6e2d0, ink: 0.55 }, 7);
  K.limb([x + 0.2, h * 0.62, z - 0.1], [x + 0.1, h * 0.94, z], h * 0.014, h * 0.008, { color: 0xe8e4d2, ink: 0.5 }, 6);
  for (let i = 0; i < 7; i++) {
    const t = 0.16 + r() * 0.55, sx = x + 0.2 * t, sy = h * t;
    K.box(h * 0.012 + 0.1, 0.16 + r() * 0.12, 0.14, [sx - h * 0.012, sy, z + 0.12], { color: 0x2a2622, ink: 0, edge: false, r: [0, 0, 0.5] });
  }
  for (let i = 0; i < 7; i++) {
    const a = -0.9 + i * 0.42, len = h * (0.1 + (i % 3) * 0.03);
    K.limb([x + 0.16, h * (0.62 + (i % 3) * 0.06), z], [x + 0.16 + Math.cos(a) * len, h * (0.78 + (i % 4) * 0.055), z + Math.sin(a) * len * 0.8], h * 0.012, h * 0.005, { color: 0xdcd8c6, ink: 0.4, edge: false }, 5);
  }
  const clumps = [
    [x + 0.16 - h * 0.09, h * 0.64, z + 0.2, h * 0.075],
    [x + 0.16 + h * 0.10, h * 0.72, z - 0.4, h * 0.085],
    [x + 0.16 - h * 0.02, h * 0.80, z + 0.3, h * 0.09],
    [x + 0.16 + h * 0.16, h * 0.86, z - 0.2, h * 0.06]
  ];
  clumps.forEach(([cx, cy, cz, rad], ci) => {
    for (let i = 0; i < 12; i++) {
      const a = r() * TAU, rr = (0.25 + r() * 0.75) * rad;
      const px = cx + Math.cos(a) * rr * 1.25, py = cy + Math.sin(a) * rr * 0.75, pz = cz + (r() - 0.5) * rr;
      const s = rad * (0.26 + r() * 0.20);
      const lit = i % 2 === 0;
      K.add(leafGeo(), { p: [px, py, pz], r: [r() * TAU, r() * TAU, r() * TAU], s: [s, s * 0.6, s], color: lit ? 0xe3a227 : 0xb9781a, color2: tintHex(lit ? 0xe3a227 : 0xb9781a, 1.08), ink: 0.55, edge: false, anim: { k: 2, amp: 0.045, phase: i + ci * 3, w: 0.75 } });
    }
    if (ci < 3) K.limb([x + 0.16, h * (0.6 + ci * 0.06), z], [cx, cy - rad * 0.25, cz], h * 0.006, h * 0.002, { color: 0x4a3b2a, ink: 0.4, edge: false }, 4);
  });
}

/* the CRT's code: a tall scrolling sheet of green text on dark phosphor */
function codeSheet(low) {
  const w = low ? 384 : 560, h = low ? 288 : 400;
  const c = canvas(w, h), x = c.getContext('2d');
  const bg = x.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, w * 0.72);
  bg.addColorStop(0, '#0e241c'); bg.addColorStop(0.72, '#081812'); bg.addColorStop(1, '#040c0a');
  x.fillStyle = bg; x.fillRect(0, 0, w, h);
  const lh = h / 17, fs = Math.round(lh * 0.62);
  const lines = [
    ['#include <vector>', 1], ['#include <cmath>', 1], ['', 0],
    ['template <typename T>', 2], ['struct Layer {', 0], ['  T w[8], b[8];', 0], ['};', 0], ['', 0],
    ['float loss(const Layer<float>& l,', 0], ['             const vec2& x) {', 0], ['  float h = dot(x, vec2(l.w[0], l.w[1]));', 0],
    ['  h += l.b[0];', 0], ['  return h > 0.f ? h : .01f * h;', 0], ['}', 0], ['', 0],
    ['int main() {', 0], ['  Layer<float> l;', 0], ['  init(l, 1e-2f);', 0], ['  for (int i = 0; i < 500; ++i) {', 0],
    ['    auto g = grad(l);', 0], ['    step(l, g, 1e-3f);', 0], ['  }', 0], ['  return 0;', 0], ['}', 0]
  ];
  x.font = `600 ${fs}px "Courier New", ui-monospace, monospace`;
  x.textBaseline = 'middle';
  x.shadowColor = 'rgba(110,255,150,.45)'; x.shadowBlur = low ? 3 : 6;
  lines.forEach(([ln, kw], i) => {
    if (!ln) return;
    x.fillStyle = ln.trim().startsWith('#') ? '#cfe6a8' : kw ? '#e8cf8a' : '#9fe6ae';
    if (ln.trim().startsWith('float loss') || ln.includes('return')) x.fillStyle = '#a8e6c8';
    x.fillText(ln, 10, 6 + i * lh + lh * 0.5);
  });
  x.shadowBlur = 0;
  x.fillStyle = 'rgba(2,10,8,.22)';
  for (let y = 0; y < h; y += 3) x.fillRect(0, y, w, 1.2);
  const vg = x.createRadialGradient(w / 2, h / 2, h * 0.25, w / 2, h / 2, h * 0.85);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,8,6,.5)');
  x.fillStyle = vg; x.fillRect(0, 0, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false;
  return t;
}

function study(ctx) {
  const { P, low, look } = ctx;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(46, 1.8, 0.5, 700);
  const atlas = new Atlas(2048), rand = rng(6037);

  /* ---------- painted surfaces ---------- */
  const A = {};
  A.floor = art(atlas, 1024, 256, (x, w, h, r) => {
    const tones = ['#96744a', '#8c6a42', '#9e7c50', '#846238', '#a48456'];
    const n = 40, bw = w / n;
    for (let i = 0; i < n; i++) {
      x.fillStyle = tones[(r() * tones.length) | 0]; x.fillRect(i * bw, 0, bw, h);
      x.strokeStyle = 'rgba(60,40,22,.34)'; x.lineWidth = 1.2;
      for (let g = 0; g < 4; g++) { x.beginPath(); const gx = i * bw + 2 + r() * (bw - 4); x.moveTo(gx, 0); x.bezierCurveTo(gx + 3, h * 0.3, gx - 3, h * 0.6, gx + 2, h); x.stroke(); }
      x.fillStyle = 'rgba(46,28,14,.6)'; x.fillRect(i * bw, 0, 1.8, h);
      let jy = r() * 90; while (jy < h) { x.fillRect(i * bw, jy, bw, 1.6); jy += 96 + r() * 120; }
    }
  });
  A.desk = art(atlas, 512, 128, (x, w, h, r) => {
    const rows = 5, bh = h / rows, tones = ['#ab7d4e', '#a27646', '#b08352', '#9a6e42'];
    for (let j = 0; j < rows; j++) {
      let xx = -r() * 120;
      while (xx < w) {
        const bw = 160 + r() * 160; x.fillStyle = tones[(r() * 4) | 0]; x.fillRect(xx, j * bh, bw, bh);
        x.strokeStyle = 'rgba(76,48,24,.3)'; x.lineWidth = 1.1;
        for (let g = 0; g < 5; g++) { const gy = j * bh + 3 + r() * (bh - 6); x.beginPath(); x.moveTo(xx + 3, gy); x.bezierCurveTo(xx + bw * 0.35, gy + (r() - 0.5) * 4, xx + bw * 0.7, gy + (r() - 0.5) * 4, xx + bw, gy); x.stroke(); }
        x.fillStyle = 'rgba(60,36,18,.5)'; x.fillRect(xx, j * bh, 1.6, bh); xx += bw;
      }
      x.fillStyle = 'rgba(60,36,18,.5)'; x.fillRect(0, j * bh, w, 1.4);
    }
  });
  A.rug = art(atlas, 512, 320, (x, w, h, r) => {
    x.fillStyle = '#e2d7b6'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#35513e'; x.fillRect(18, 18, w - 36, h - 36);
    x.fillStyle = '#e2d7b6'; x.fillRect(38, 38, w - 76, h - 76);
    x.fillStyle = '#2f4a36'; x.fillRect(48, 48, w - 96, h - 96);
    for (let i = 0; i < 5; i++) {
      x.strokeStyle = i % 2 ? '#c9a24e' : '#e2d7b6'; x.lineWidth = 9;
      x.beginPath(); x.moveTo(0, 30 + i * 12); x.lineTo(w, 30 + i * 12); x.stroke();
      x.beginPath(); x.moveTo(0, h - 42 + i * 12); x.lineTo(w, h - 42 + i * 12); x.stroke();
    }
    for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) {
      const cx = 78 + i * 72, cy = 98 + j * 52;
      x.fillStyle = '#c9a24e'; x.beginPath(); x.moveTo(cx, cy - 15); x.lineTo(cx + 13, cy); x.lineTo(cx, cy + 15); x.lineTo(cx - 13, cy); x.fill();
      x.fillStyle = '#e2d7b6'; x.beginPath(); x.arc(cx, cy, 3.4, 0, TAU); x.fill();
    }
    x.strokeStyle = 'rgba(34,52,40,.4)'; x.lineWidth = 1;
    for (let i = 0; i < w; i += 4) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 14); x.stroke(); x.beginPath(); x.moveTo(i, h); x.lineTo(i, h - 14); x.stroke(); }
  });
  A.paper = art(atlas, 448, 300, (x, w, h, r) => {
    const mid = w / 2;
    x.fillStyle = '#d9ccb0'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#f7efd7'; x.fillRect(8, 8, mid - 14, h - 16);
    x.fillStyle = '#fbf4e2'; x.fillRect(mid + 6, 8, mid - 14, h - 16);
    const g = x.createLinearGradient(mid - 30, 0, mid + 30, 0);
    g.addColorStop(0, 'rgba(62,52,36,0)'); g.addColorStop(.44, 'rgba(62,52,36,.24)');
    g.addColorStop(.56, 'rgba(62,52,36,.24)'); g.addColorStop(1, 'rgba(62,52,36,0)');
    x.fillStyle = g; x.fillRect(mid - 30, 8, 60, h - 16);
    x.strokeStyle = 'rgba(96,120,152,.2)'; x.lineWidth = 1;
    for (let y = 36; y < h - 12; y += 23) {
      x.beginPath(); x.moveTo(18, y); x.lineTo(mid - 16, y); x.stroke();
      x.beginPath(); x.moveTo(mid + 16, y); x.lineTo(w - 18, y); x.stroke();
    }
    // spiral binding down the gutter
    x.strokeStyle = '#3b3834'; x.lineWidth = 2.1;
    for (let y = 26; y < h - 16; y += 15) { x.beginPath(); x.ellipse(mid, y, 8, 3.6, 0, 0, TAU); x.stroke(); }
    x.lineWidth = 1.2; x.beginPath(); x.moveTo(mid, 18); x.lineTo(mid, h - 18); x.stroke();
    const hand = (txt, px, py, ang, size) => {
      x.save(); x.translate(px, py); x.rotate(ang);
      x.font = 'italic ' + size + 'px Georgia, serif'; x.fillStyle = 'rgba(40,46,72,.92)';
      x.fillText(txt, 0, 0); x.restore();
    };
    hand('iħ ∂ψ/∂t = Ĥψ', 34, 64, -0.035, 18);
    hand('∇²φ = 4πρ', 42, 104, 0.022, 18);
    hand('λ = h / p', 36, 144, -0.018, 18);
    hand('S = k ln W', 40, 184, 0.026, 18);
    hand('E < 0 → bound', 30, 232, -0.012, 16);
    hand('φ(x) = ∑ aₙ ψₙ(x)', mid + 36, 72, -0.03, 18);
    hand('n = 1, 2, 3 …', mid + 42, 104, 0.02, 15);
    x.strokeStyle = 'rgba(42,48,76,.9)'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(30, 174); x.bezierCurveTo(78, 166, 116, 182, 188, 172); x.stroke();
    x.beginPath(); x.moveTo(mid + 36, 140); x.bezierCurveTo(mid + 82, 100, mid + 134, 176, mid + 184, 134); x.stroke();
    x.beginPath(); x.moveTo(mid + 40, 205); x.lineTo(mid + 188, 205); x.stroke();
    for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(mid + 66 + i * 30, 178, 4.2, 0, TAU); x.stroke(); }
    x.beginPath(); x.moveTo(mid + 176, 228); x.lineTo(mid + 132, 228); x.lineTo(mid + 142, 222); x.moveTo(mid + 132, 228); x.lineTo(mid + 142, 234); x.stroke();
    x.setLineDash([3, 5]); x.beginPath(); x.moveTo(210, 150); x.lineTo(270, 128); x.stroke(); x.setLineDash([]);
    x.font = 'italic 13px Georgia, serif'; x.fillStyle = 'rgba(40,46,72,.8)';
    x.save(); x.translate(214, 246); x.rotate(-0.02); x.fillText('eigenvalue problem', 0, 0); x.restore();
  });
  A.note = art(atlas, 128, 128, (x, w, h) => {
    x.fillStyle = '#e8ce72'; x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(255,255,255,.16)'; for (let i = 0; i < 16; i++) x.fillRect(0, i * 9, w, 2);
    x.fillStyle = '#3a3226'; x.font = 'italic 20px Georgia, serif';
    x.save(); x.translate(14, 34); x.rotate(-0.05); x.fillText('HΨ = EΨ', 0, 0); x.restore();
    x.save(); x.translate(20, 64); x.rotate(0.04); x.fillText('iħ ∂ψ/∂t', 0, 0); x.restore();
    x.strokeStyle = 'rgba(60,50,30,.6)'; x.lineWidth = 2; x.beginPath(); x.moveTo(16, 88); x.lineTo(100, 84); x.stroke();
    x.font = 'italic 13px Georgia, serif'; x.fillText('λ = h/p', 28, 110);
    x.fillStyle = 'rgba(120,90,20,.18)'; x.fillRect(0, h - 14, w, 14);
  });
  A.board = art(atlas, 160, 160, (x, w, h) => {
    x.fillStyle = '#3a2c20'; x.fillRect(0, 0, w, h);
    const s = (w - 16) / 8;
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
      x.fillStyle = (i + j) % 2 ? '#6a4a34' : '#e4d7b4'; x.fillRect(8 + i * s, 8 + j * s, s, s);
      x.strokeStyle = 'rgba(40,26,16,.35)'; x.lineWidth = 1; x.strokeRect(8 + i * s, 8 + j * s, s, s);
    }
    x.strokeStyle = '#2a1e14'; x.lineWidth = 3; x.strokeRect(4, 4, w - 8, h - 8);
  });
  A.cork = art(atlas, 256, 192, (x, w, h, r) => {
    x.fillStyle = '#bc9660'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${80 + r() * 90},${56 + r() * 70},${26 + r() * 44},${0.18 + r() * 0.4})`; x.fillRect(r() * w, r() * h, 1 + r() * 4, 1 + r() * 3); }
    x.strokeStyle = 'rgba(70,46,20,.28)'; x.lineWidth = 1;
    for (let i = 0; i < 8; i++) { x.beginPath(); x.moveTo(r() * w, 0); x.lineTo(r() * w, h); x.stroke(); }
  });
  A.sketch1 = art(atlas, 112, 140, (x, w, h) => {
    x.fillStyle = '#e8e0c8'; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#2c3a52'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(14, 40); x.lineTo(48, 40); x.lineTo(48, 26); x.lineTo(84, 26); x.lineTo(84, 56); x.lineTo(14, 56); x.closePath(); x.stroke();
    for (const s of [[14, 40], [84, 26]]) { x.beginPath(); x.arc(s[0], s[1], 9, 0, TAU); x.stroke(); }
    x.beginPath(); x.moveTo(48, 84); x.lineTo(54, 74); x.lineTo(62, 94); x.lineTo(70, 74); x.lineTo(76, 84); x.stroke();
    x.beginPath(); x.moveTo(14, 108); x.lineTo(96, 108); x.moveTo(14, 120); x.lineTo(64, 120); x.stroke();
    x.fillStyle = '#b0472f'; x.beginPath(); x.arc(84, 62, 4, 0, TAU); x.fill();
  });
  A.sketch2 = art(atlas, 112, 140, (x, w, h) => {
    x.fillStyle = '#ece4cc'; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#3a3a32'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(18, 16); x.lineTo(18, 118); x.lineTo(98, 118); x.stroke();
    x.strokeStyle = '#476a4e'; x.lineWidth = 2.4; x.beginPath(); x.moveTo(18, 112);
    for (let i = 1; i <= 8; i++) x.lineTo(18 + i * 10, 112 - i * 8 - Math.sin(i * 1.3) * 10);
    x.stroke();
    x.fillStyle = '#b0472f'; for (let i = 0; i < 7; i++) { x.beginPath(); x.arc(24 + i * 11, 112 - i * 8 - Math.sin((i + 1) * 1.3) * 10, 2.4, 0, TAU); x.fill(); }
    x.strokeStyle = '#8a8a7a'; x.lineWidth = 1; x.beginPath(); x.moveTo(18, 30); x.lineTo(98, 30); x.moveTo(18, 60); x.lineTo(98, 60); x.moveTo(60, 16); x.lineTo(60, 118); x.stroke();
  });
  A.sketch3 = art(atlas, 112, 140, (x, w, h) => {
    x.fillStyle = '#e6dfc6'; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#2f3a2c'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(56, 112); x.lineTo(56, 92); x.lineTo(30, 80); x.lineTo(20, 86); x.stroke();
    x.beginPath(); x.moveTo(56, 92); x.lineTo(80, 78); x.lineTo(94, 84); x.stroke();
    x.beginPath(); x.moveTo(56, 76); x.lineTo(48, 58); x.lineTo(58, 50); x.stroke();
    x.beginPath(); x.arc(58, 44, 8, 0, TAU); x.stroke();
    x.beginPath(); x.moveTo(56, 64); x.lineTo(44, 68); x.moveTo(56, 64); x.lineTo(70, 66); x.stroke();
    x.fillStyle = '#c9a24e'; x.beginPath(); x.ellipse(86, 40, 12, 7, 0.4, 0, TAU); x.fill();
    x.strokeStyle = '#2f3a2c'; x.beginPath(); x.ellipse(86, 40, 12, 7, 0.4, 0, TAU); x.stroke();
  });
  A.clock = art(atlas, 128, 128, (x, w, h) => {
    x.fillStyle = '#efe6cc'; x.beginPath(); x.arc(64, 64, 60, 0, TAU); x.fill();
    x.strokeStyle = '#2a2620'; x.lineWidth = 5; x.stroke();
    x.lineWidth = 3; for (let i = 0; i < 12; i++) { const a = i * TAU / 12; x.beginPath(); x.moveTo(64 + Math.cos(a) * 48, 64 + Math.sin(a) * 48); x.lineTo(64 + Math.cos(a) * 55, 64 + Math.sin(a) * 55); x.stroke(); }
    x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); x.moveTo(64, 64); x.lineTo(64 + 20, 64 - 18); x.stroke();
    x.lineWidth = 4; x.beginPath(); x.moveTo(64, 64); x.lineTo(64 - 8, 64 - 40); x.stroke();
    x.fillStyle = '#b0472f'; x.beginPath(); x.arc(64, 64, 4.4, 0, TAU); x.fill();
  });
  A.plate = art(atlas, 128, 64, (x, w, h) => {
    x.fillStyle = '#c8c2ae'; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#4a4a44'; x.lineWidth = 2; x.strokeRect(5, 5, w - 10, h - 10);
    x.fillStyle = '#4a4a44'; x.fillRect(12, 18, 54, 4); x.fillRect(12, 28, 34, 3); x.fillRect(12, 36, 62, 3);
    for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(94 + (i % 2) * 14, 20 + (i >> 1) * 16, 4, 0, TAU); x.stroke(); }
  });
  const tex = atlas.texture();

  const skyU = { uSkyTop: { value: v3(P.skyTop) }, uSkyMid: { value: v3(P.skyMid) }, uSkyHor: { value: v3(P.skyHor) } };
  scene.add(skyMesh(ctx, { glsl: GRADIENT_SKY, uniforms: skyU }));
  const mats = inkMats(ctx, tex);
  const K = new Kit(false, P.ink);
  const plaster = { color: P.plaster, color2: P.plaster2, mottle: 0.34, ink: 1, edge: false };
  const oakO = { color: P.oak, color2: P.oakHi, mottle: 1, ink: 0.9 };
  const brass = 0xb88a3a;

  /* ---------- the room shell ---------- */
  // floor
  K.box(110, 1, 78, [5, -0.5, 24], { color: P.oakLo, ink: 0.4, edge: false });
  flat(K, A.floor, [5, 0.02, 24], [96, 60], { r: [-PI / 2, 0, 0] });
  flat(K, A.rug, [-15, 0.06, 10], [19, 13], { r: [-PI / 2, 0, 0.02] });
  // back wall around the window opening: window x -8..22, y 8.8..21.4
  const WX0 = -10, WX1 = 20, WY0 = 8.8, WY1 = 21.4;
  K.box(4.5, 27.4, 3, [-12.25, 13.7, -5.5], plaster);
  K.box(30, 27.4, 3, [35, 13.7, -5.5], plaster);
  // the left wall, seen receding from the corner
  K.box(1, 27.4, 46, [-15, 13.7, 17], plaster);
  K.box(0.26, 8.5, 44, [-14.37, 4.25, 16], { color: tintHex(P.wainscot, 0.7), ink: 0.5, edge: false });
  for (let z = -3; z < 38; z += 2.15) K.box(0.22, 8.15, 2.05, [-14.24, 4.15, z + 1.02], { color: tintHex(P.wainscot, 0.94 + rand() * 0.12), ink: 0.35, edge: false });
  K.box(0.8, 0.42, 46, [-14.2, 8.62, 17], { color: P.trim, ink: 0.85, edge: false });
  K.box(0.6, 0.9, 46, [-14.22, 0.45, 17], { color: tintHex(P.trim, 0.82), ink: 0.7, edge: false });
  K.box(30, WY0, 3, [5, WY0 / 2, -5.5], plaster);
  K.box(30, 27.4 - WY1, 3, [5, (27.4 + WY1) / 2, -5.5], plaster);
  // ceiling and side walls (close the box at the tall framing)
  K.box(110, 0.8, 78, [5, 27.5, 24], { color: P.plaster, color2: tintHex(P.plaster, 0.86), ink: 0.4, edge: false });
  K.box(1, 28, 78, [-45, 14, 24], { color: P.wainscot, ink: 0.5, edge: false });
  K.box(1, 28, 78, [55, 14, 24], { color: P.wainscot, ink: 0.5, edge: false });
  // wainscot: painted boards with a rail and baseboard
  const WC = P.wainscot, WH = 8.5;
  K.box(100, WH, 0.24, [5, WH / 2, -3.88], { color: tintHex(WC, 0.7), ink: 0.5, edge: false });
  const board = (x0, x1) => {
    const n = Math.max(2, Math.round((x1 - x0) / 2.15));
    for (let i = 0; i < n; i++) {
      const w = (x1 - x0) / n;
      K.box(w - 0.08, WH - 0.35, 0.22, [x0 + w * (i + 0.5), WH / 2 - 0.1, -3.76], { color: tintHex(WC, 0.94 + rand() * 0.12), ink: 0.35, edge: false });
    }
  };
  board(-14.5, -10); board(-10, 20); board(20, 55);
  K.box(100, 0.42, 0.8, [5, WH + 0.12, -3.7], { color: P.trim, ink: 0.85, edge: false });
  K.box(100, 0.9, 0.6, [5, 0.45, -3.66], { color: tintHex(P.trim, 0.82), ink: 0.7, edge: false });
  // window frame, sill and mullions
  const fo = { color: P.trim, ink: 0.8, edge: false };
  K.box(0.95, WY1 - WY0 + 1.2, 1.5, [WX0 + 0.47, (WY0 + WY1) / 2, -3.5], fo);
  K.box(0.95, WY1 - WY0 + 1.2, 1.5, [WX1 - 0.47, (WY0 + WY1) / 2, -3.5], fo);
  K.box(31.0, 0.95, 1.5, [5, WY1 - 0.47, -3.5], fo);
  K.box(31.0, 0.95, 1.5, [5, WY0 + 0.47, -3.5], fo);
  for (const mx of [0, 10]) K.box(0.56, WY1 - WY0, 1.2, [mx, (WY0 + WY1) / 2, -3.55], fo);
  K.box(30, 0.52, 1.2, [5, 15.1, -3.55], fo);
  K.add(rbox(32.4, 0.85, 3.0, 0.22), { p: [5, WY0 - 0.15, -2.7], color: P.trim, ink: 0.95, edge: false });
  K.box(31.4, 0.5, 0.5, [5, WY0 - 0.95, -1.6], { color: tintHex(P.trim, 0.82), ink: 0.5, edge: false });
  // a small jar and a sprig on the sill, right of the frame
  K.cyl(0.72, 0.6, 1.4, [24.2, WY0 + 0.55, -2.6], { color: 0x6a8a84, ink: 0.6 }, 10);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.24;
    K.limb([24.2, WY0 + 1.2, -2.6], [24.2 + Math.cos(a) * 1.1, WY0 + 2.6 + (i % 2) * 0.5, -2.6 + Math.sin(a) * 0.7], 0.05, 0.04, { color: 0x3f6a4a, ink: 0.3, edge: false }, 4);
    K.add(leafGeo(), { p: [24.2 + Math.cos(a) * 1.1, WY0 + 2.6 + (i % 2) * 0.5, -2.6 + Math.sin(a) * 0.7], r: [-0.4, a, 0.3], s: [0.32, 0.32, 0.32], color: i % 2 ? 0x4a7a52 : 0x5e8a5a, ink: 0.45, edge: false, anim: { k: 2, amp: 0.06, phase: i, w: 0.6 } });
  }

  /* ---------- the bookshelf, against the left wall ---------- */
  const SK = new Kit(false, P.ink);
  const BX = 0, BW = 13.4, BD = 3.9, BH = 23.6, bz = 0;
  const shelfB = { color: P.oakHi, color2: P.oak, mottle: 1, ink: 0.9 };
  SK.box(0.62, BH, BD, [BX - BW / 2 + 0.31, BH / 2, bz], shelfB);
  SK.box(0.62, BH, BD, [BX + BW / 2 - 0.31, BH / 2, bz], shelfB);
  SK.box(BW, BH, 0.28, [BX, BH / 2, -1.92], { color: tintHex(P.oakLo, 0.7), ink: 0.4, edge: false });
  const shelfY = [1.15, 5.35, 9.55, 13.75, 17.95, 22.15];
  shelfY.forEach((y) => SK.box(BW, 0.42, BD, [BX, y, bz], { ...shelfB, edge: false }));
  SK.box(BW + 0.4, 0.5, BD + 0.4, [BX, BH + 0.25, bz + 0.2], { ...shelfB, edge: false });
  SK.box(BW, 1.15, BD + 0.4, [BX, 0.58, bz + 0.2], { ...shelfB, edge: false });
  const bookCols = [0x223a62, 0x2c4a7c, 0x1a2a48, 0xe2dcc4, 0xd4c8a8, 0x9a3a32, 0x762a28, 0x3a586a, 0x8a6a3a, 0x304a6e];
  const rowBooks = (x0, x1, y0, hMax) => {
    let x = x0 + 0.15;
    while (x < x1 - 0.6) {
      const rr = rand();
      if (rr < 0.1 && x1 - x > 4.2) {
        const n = 2 + ((rand() * 3) | 0), sw = 2.6 + rand() * 0.9; let yy = y0;
        for (let i = 0; i < n; i++) {
          const th = 0.32 + rand() * 0.24;
          SK.box(sw - rand() * 0.3, th, 2.7, [x + sw / 2 + (rand() - 0.5) * 0.24, yy + th / 2, bz], { color: bookCols[(rand() * bookCols.length) | 0], color2: bookCols[(rand() * bookCols.length) | 0], ink: 0.55 });
          yy += th;
        }
        x += sw + 0.3; continue;
      }
      const bwd = 0.48 + rand() * 0.55, bh = hMax * (0.7 + rand() * 0.3), c = bookCols[(rand() * bookCols.length) | 0];
      if (rr < 0.19 && x1 - x > 3.4) {
        const l = 0.2 + rand() * 0.2;
        SK.box(bwd, bh, 2.7, [x + bwd / 2 + Math.sin(l) * bh / 2, y0 + Math.cos(l) * bh / 2, bz], { color: c, color2: tintHex(c, 1.14), ink: 0.55, r: [0, 0, -l] });
        x += bwd + Math.sin(l) * bh + 0.2; continue;
      }
      SK.box(bwd, bh, 2.6 + rand() * 0.3, [x + bwd / 2, y0 + bh / 2, bz + 0.1], { color: c, color2: tintHex(c, 1.12), ink: 0.55 });
      if (rand() < 0.24) SK.box(bwd + 0.02, 0.16, 2.75, [x + bwd / 2, y0 + bh * 0.76, bz + 0.12], { color: 0xd8b25a, ink: 0, edge: false });
      if (rand() < 0.16) SK.box(bwd + 0.02, 0.12, 2.75, [x + bwd / 2, y0 + bh * 0.18, bz + 0.12], { color: 0xe6dfc8, ink: 0, edge: false });
      x += bwd + 0.035;
    }
  };
  const L0 = BX - BW / 2 + 0.62, R0 = BX + BW / 2 - 0.62;
  rowBooks(L0, R0, 1.36, 3.7);
  rowBooks(L0, R0 - 2.8, 5.56, 3.65);
  rowBooks(L0, R0, 9.76, 3.6);
  rowBooks(L0 + 2.4, R0, 13.96, 3.55);
  rowBooks(L0, R0 - 3.2, 18.16, 3.5);
  // a plant and a small bowl on the shelf
  SK.cyl(0.95, 0.72, 1.35, [R0 - 1.3, 18.16 + 0.9, bz], { color: 0x9a6a4a, color2: 0xb8825a, ink: 0.7 }, 10);
  SK.cyl(0.45, 0.45, 0.12, [R0 - 1.3, 19.55, bz], { color: 0x3a2a20, ink: 0, edge: false }, 10);
  for (let i = 0; i < 8; i++) {
    const a = i * 0.85;
    SK.add(leafGeo(), { p: [R0 - 1.3, 19.5 + (i % 3) * 0.28, bz], r: [-0.5 - (i % 2) * 0.3, a, 0.2], s: [0.42, 0.42, 0.42], color: i % 2 ? 0x3f7a4c : 0x548a58, color2: 0x6a9a68, ink: 0.5, mottle: 1, edge: false, anim: { k: 2, amp: 0.1, phase: i, w: 0.7 } });
  }
  SK.cyl(1.15, 0.85, 1.15, [L0 + 3.2, 18.16 + 0.75, bz], { color: 0x3a5a6a, color2: 0x507080, ink: 0.7 }, 12);
  SK.cyl(0.95, 0.95, 0.14, [L0 + 3.2, 18.9, bz], { color: 0x243a48, ink: 0, edge: false }, 12);
  // books stacked on top, and a tin
  for (let i = 0; i < 3; i++) SK.box(3.3, 0.34, 2.4, [BX - 2.4 + (i % 2) * 0.2, BH + 0.65 + i * 0.36, bz], { color: bookCols[(i * 3 + 1) % bookCols.length], ink: 0.6, r: [0, i * 0.08, 0] });
  SK.cyl(0.85, 0.85, 1.5, [BX + 2.6, BH + 1.25, bz], { color: 0xb0472f, color2: 0xc85a3a, ink: 0.7, mottle: 0.7 }, 12);

  const shelfGrp = SK.build(mats); shelfGrp.rotation.y = PI / 2; shelfGrp.position.set(-12.6, 0, 4.0); scene.add(shelfGrp);

  /* ---------- right wall: cork board, control box, clock ---------- */
  const CB = 27.9, CY = 16.5;
  K.add(rbox(11.4, 8.6, 0.8, 0.18), { p: [CB, CY, -3.72], color: P.oak, color2: P.oakHi, ink: 1, mottle: 1, edge: false });
  flat(K, A.cork, [CB, CY, -3.3], [10.3, 7.5]);
  const sketch = (rect, x, y, w, h, rz) => {
    K.box(w + 0.1, h + 0.1, 0.08, [CB + x, CY + y, -3.26], { color: 0xf2ead6, ink: 0.4, edge: false, r: [0, 0, rz] });
    K.add(G.plane, { p: [CB + x + 0.02, CY + y, -3.2], s: [w, h, 1], r: [0, 0, rz], tex: rect, ink: 0, edge: false, mottle: 0 });
    K.sphere(0.16, [CB + x, CY + y + h / 2 - 0.25, -3.1], { color: 0xb0472f, ink: 0.3, edge: false });
  };
  sketch(A.sketch1, -2.9, 1.0, 2.7, 3.4, 0.05);
  sketch(A.sketch2, 1.1, 1.4, 2.7, 3.4, -0.06);
  sketch(A.sketch3, 3.4, -0.9, 2.6, 3.2, 0.04);
  K.box(3.2, 0.08, 0.08, [CB - 0.6, CY + 3.4, -3.1], { color: 0x5a5040, ink: 0.3, edge: false });
  for (const [px, pc] of [[-2.3, 0x3a5a8a], [0.6, 0xc9a24e], [2.6, 0x3a5a8a]]) K.sphere(0.15, [CB + px, CY + 3.4, -3.05], { color: pc, ink: 0.3, edge: false });
  // DIN rail and the grey control box
  K.box(4.9, 0.6, 0.55, [21.7, 12.1, -3.88], { color: 0x9aa0a2, ink: 0.5, edge: false });
  K.add(rbox(4.2, 6.4, 1.5, 0.16), { p: [21.7, 13.9, -3.55], color: 0x8a9298, color2: 0xa4acb0, ink: 1, mottle: 0.6, edge: false });
  flat(K, A.plate, [21.7, 15.7, -2.77], [2.8, 1.4]);
  for (let i = 0; i < 3; i++) {
    const lx = 21.7 + (i - 1) * 1.15;
    K.cyl(0.46, 0.46, 0.22, [lx, 13.0, -2.82], { color: 0x2a2e30, ink: 0.5, edge: false, r: [PI / 2, 0, 0] }, 12);
    K.sphere(0.36, [lx, 13.0, -2.7], { color: [0x72d082, 0xe0a83a, 0xd05038][i], glow: i === 0 || i === 1 ? 0.8 : 0.5, ink: 0.5, edge: false });
  }
  K.box(1.2, 0.5, 0.3, [22.9, 11.6, -2.8], { color: 0x3a3e40, ink: 0.5, edge: false });
  K.box(0.22, 0.9, 0.22, [23.7, 11.9, -2.84], { color: 0x2a2e30, ink: 0.4, edge: false, r: [0.4, 0, 0] });
  K.cyl(0.24, 0.24, 7.5, [21.7, 8.1, -3.75], { color: 0x8a9298, color2: 0x9aa2a6, ink: 0.5, edge: false }, 8);
  // clock
  K.cyl(2.05, 2.05, 0.55, [11.0, 23.2, -3.6], { color: P.oak, color2: P.oakHi, ink: 0.8, r: [PI / 2, 0, 0] }, 24);
  flat(K, A.clock, [11.0, 23.2, -3.28], [3.7, 3.7]);

  /* ---------- the desk ---------- */
  const DX = 9.5, DZW = 10.2, DW = 35, DD = 8.0, DT = 7.4;
  K.add(rbox(DW, 0.95, DD, 0.3), { p: [DX, DT - 0.48, DZW], color: P.oak, color2: P.oakHi, ink: 1, mottle: 0.9, edge: false });
  flat(K, A.desk, [DX, DT + 0.02, DZW], [DW - 0.4, DD - 0.3], { r: [-PI / 2, 0, 0] });
  K.box(DW, 0.5, 0.45, [DX, DT - 0.95, DZW + DD / 2 - 0.15], { color: tintHex(P.oakLo, 0.86), ink: 0.6, edge: false });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.add(rbox(1.5, DT - 0.95, 1.5, 0.18), { p: [DX + sx * (DW / 2 - 1.3), (DT - 0.95) / 2, DZW + sz * (DD / 2 - 1.4)], color: P.oak, color2: P.oakLo, ink: 0.9, mottle: 1, edge: false });
  K.box(9.4, 1.5, 0.5, [DX + 8.4, DT - 2.0, DZW + DD / 2 - 0.28], { color: tintHex(P.oakHi, 1.04), ink: 0.7, edge: false });
  for (const kx of [6.3, 10.5]) K.sphere(0.24, [DX + kx, DT - 2.0, DZW + DD / 2 + 0.02], { color: brass, ink: 0.4, edge: false });
  K.box(9.0, 1.5, 0.5, [DX + 8.4, DT - 3.65, DZW + DD / 2 - 0.28], { color: tintHex(P.oakHi, 0.98), ink: 0.7, edge: false });
  for (const kx of [6.3, 10.5]) K.sphere(0.24, [DX + kx, DT - 3.65, DZW + DD / 2 + 0.02], { color: brass, ink: 0.4, edge: false });

  /* ---------- CRT ---------------- */
  const CX = 8.4, CZ = 9.0, CR = -0.12, cc = Math.cos(CR), cs = Math.sin(CR);
  const rp = (x, y, z) => [CX + x * cc + z * cs, DT + y, CZ - x * cs + z * cc];
  const beige = { color: P.beige, color2: P.beige2, mottle: 0.55, ink: 1, rust: 0 };
  K.add(rbox(9.6, 6.9, 5.0, 0.5), { ...beige, p: rp(0, 3.45, 0), r: [0, CR, 0], edge: false });
  K.add(rbox(6.6, 5.2, 3.2, 0.5), { ...beige, color: tintHex(P.beige, 0.9), p: rp(0, 3.5, -2.6), r: [0, CR, 0], edge: false });
  K.add(rbox(8.1, 5.75, 0.7, 0.24), { p: rp(0, 3.58, 2.28), color: tintHex(P.beige, 0.9), color2: tintHex(P.beige, 1.02), ink: 0.85, edge: false, r: [0, CR, 0] });
  K.box(7.7, 5.3, 0.22, rp(0, 3.58, 2.48), { color: 0x2a2a28, ink: 0.5, edge: false, r: [0, CR, 0] });
  const scr = rp(0, 3.58, 2.8);
  // screen: one shader plane of scrolling code
  // (added after the kit, so the texture and the animation can be its own draw)
  K.box(5.3, 3.8, 2.4, rp(0, 2.9, -3.5), { ...beige, color: tintHex(P.beige, 0.82), ink: 0.8, edge: false, r: [0, CR, 0] });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.cyl(0.32, 0.28, 0.3, [CX + sx * 3.9 * cc - sz * 1.6 * cs, DT - 0.1, CZ - sx * 3.9 * cs + sz * 1.6 * cc], { color: 0x3a3630, ink: 0.5, edge: false, r: [0, CR, 0] }, 8);
  // knobs, vents and the power light
  for (const ky of [1.7, 2.35]) K.cyl(0.26, 0.26, 0.18, rp(3.3, ky, 2.72), { color: 0x8a8274, ink: 0.4, edge: false, r: [PI / 2, CR, 0] }, 10);
  for (let i = 0; i < 4; i++) K.box(0.9, 0.07, 0.05, rp(3.1, 1.0 + i * 0.22, 2.73), { color: 0x6a6358, ink: 0, edge: false, r: [0, CR, 0] });
  K.sphere(0.13, rp(4.1, 0.85, 2.74), { color: 0x9ad86a, glow: 0.7, ink: 0, edge: false });
  // sticky note on the bezel
  K.add(G.plane, { p: rp(2.65, 6.1, 2.76), s: [1.9, 1.9, 1], r: [0, CR, -0.08], tex: A.note, ink: 0, edge: false, mottle: 0 });
  // pencil on the desk beside the monitor
  K.limb([14.6, DT + 0.12, 11.4], [17.2, DT + 0.12, 10.7], 0.08, 0.08, { color: 0xd8b24a, ink: 0.4, edge: false }, 5);
  K.limb([14.6, DT + 0.12, 11.4], [14.2, DT + 0.12, 11.5], 0.08, 0.08, { color: 0xc9a38a, ink: 0.3, edge: false }, 5);

  /* ---------- keyboard ---------- */
  const KBX = 8.6, KBZ = 12.55;
  K.add(rbox(11.4, 0.62, 3.9, 0.18), { p: [KBX, DT + 0.31, KBZ], color: P.beige, color2: tintHex(P.beige, 1.05), ink: 0.8, mottle: 0.4, edge: false, r: [0, 0.03, 0] });
  const keyCol = [0xd8cbac, 0xd2c4a2, 0xb9ad94, 0xc9bc9e];
  for (let row = 0; row < 5; row++) {
    const n = row === 4 ? 8 : 14, kw = 0.63, gap = 0.09;
    const total = n * (kw + gap) - gap, x0 = KBX - total / 2;
    for (let i = 0; i < n; i++) {
      const wide = row === 4 && i > 0 && i < 6 ? 1.8 : 1;
      const x = x0 + i * (kw + gap) + (wide > 1 ? 0.9 : 0);
      if (row === 4 && i > 0 && i < 6) continue;
      K.box(kw * wide, 0.26, 0.56, [x + (kw * wide) / 2 - 0.05, DT + 0.72, KBZ - 1.6 + row * 0.72], { color: keyCol[(row + i) % 4], ink: 0.35, edge: 0.6 });
    }
  }
  K.box(3.4, 0.26, 0.56, [KBX, DT + 0.72, KBZ + 1.28], { color: 0xc4b696, ink: 0.4, edge: false });

  /* ---------- notebook, glasses, floppies, mug, tea, chess, cable ---------- */
  // notebook
  const NBX = 0.7, NBZ = 12.1, NBR = 0.28;
  K.box(6.15, 0.07, 4.4, [NBX, DT + 0.035, NBZ], { color: 0x4a3f3a, ink: 0.45, edge: false, r: [0, NBR, 0] });
  K.box(5.95, 0.05, 4.25, [NBX, DT + 0.085, NBZ], { color: 0xe6dcc2, ink: 0.2, edge: false, r: [0, NBR, 0] });
  K.add(G.plane, { p: [NBX, DT + 0.115, NBZ], s: [6.0, 4.3, 1], r: [-PI / 2, 0, NBR], tex: A.paper, ink: 0, edge: false, mottle: 0 });
  { const gx = Math.sin(NBR), gz = Math.cos(NBR);
    K.limb([NBX - gx * 1.95, DT + 0.125, NBZ - gz * 1.95], [NBX + gx * 1.95, DT + 0.125, NBZ + gz * 1.95], 0.022, 0.022, { color: 0x3a3a3a, ink: 0.3, edge: false }, 4);
    for (let i = 0; i < 11; i++) { const t = -1.85 + i * 0.37; K.add(new THREE.TorusGeometry(0.075, 0.016, 4, 8, PI), { p: [NBX + gx * t, DT + 0.128, NBZ + gz * t], r: [PI / 2, 0, -NBR], color: 0x3a3a3a, ink: 0.25, edge: false }); } }
  // round glasses
  for (const gx of [-0.36, 0.36]) K.add(new THREE.TorusGeometry(0.33, 0.026, 5, 18), { p: [NBX + gx * Math.cos(NBR) + 1.55, DT + 0.15, NBZ - 0.35 + gx * Math.sin(NBR)], r: [-PI / 2 + 0.08, 0, NBR], color: 0x2f2c26, ink: 0.3, edge: false });
  K.limb([NBX + 1.2, DT + 0.155, NBZ - 0.37], [NBX + 1.55, DT + 0.155, NBZ - 0.37], 0.022, 0.022, { color: 0x2f2c26, ink: 0.25, edge: false }, 4);
  for (const s of [-1, 1]) K.limb([NBX + 1.55 + 1.2 * s, DT + 0.15, NBZ - 0.35], [NBX + 1.55 + 1.18 * s, DT + 0.15, NBZ + 0.45], 0.018, 0.014, { color: 0x2f2c26, ink: 0.25, edge: false }, 3);
  // floppies, front left
  for (let i = 0; i < 3; i++) {
    const fx = 4.2 + i * 0.5, fz = 14.3 - i * 0.4, fr = -0.2 + i * 0.25;
    K.add(rbox(2.3, 0.14, 2.3, 0.06), { p: [fx, DT + 0.14 + i * 0.15, fz], r: [0, fr, 0], color: 0x30303a, color2: 0x42424e, ink: 0.6, edge: false });
    K.add(G.plane, { p: [fx, DT + 0.215 + i * 0.15, fz], s: [1.5, 1.1, 1], r: [-PI / 2, 0, fr], tex: A.plate, ink: 0, edge: false, mottle: 0 });
    K.add(rbox(0.75, 0.03, 0.5, 0.02), { p: [fx + 0.75 * Math.cos(fr), DT + 0.22 + i * 0.15, fz - 0.75 * Math.sin(fr)], r: [0, fr, 0], color: 0xb8bcc0, ink: 0, edge: false });
  }
  // cardboard box of floppies
  const BOX = [-4.0, 13.4];
  K.box(3.7, 1.8, 2.8, [BOX[0], DT + 0.9, BOX[1]], { color: 0xb08c5c, color2: 0xc4a274, ink: 0.9, mottle: 1 });
  K.box(3.2, 0.2, 2.3, [BOX[0], DT + 1.82, BOX[1]], { color: 0x8a6a42, ink: 0.5, edge: false });
  K.box(3.1, 0.03, 2.2, [BOX[0], DT + 1.94, BOX[1]], { color: 0x2a2a30, ink: 0, edge: false });
  for (let i = 0; i < 4; i++) K.box(1.8, 1.2, 0.09, [BOX[0] - 1.0 + i * 0.62, DT + 1.55, BOX[1] - 0.1 + (i % 2) * 0.1], { color: i % 2 ? 0x3a3a44 : 0x2c2c34, ink: 0.5, r: [0, (i % 2 ? 0.08 : -0.06), 0] });
  K.box(2.0, 0.6, 0.03, [BOX[0], DT + 1.0, BOX[1] + 1.42], { color: 0xe0d8c0, ink: 0.4, edge: false });
  // mug
  K.cyl(1.05, 1.0, 1.75, [1.4, DT + 0.88, 9.2], { color: 0xe8e4d6, color2: 0xf2efe4, ink: 0.8, mottle: 0.5 }, 16);
  K.cyl(0.92, 0.92, 0.1, [1.4, DT + 1.6, 9.2], { color: 0x4a2e1e, ink: 0, edge: false }, 16);
  K.add(new THREE.TorusGeometry(0.55, 0.14, 6, 14, PI * 1.3), { p: [2.45, DT + 1.0, 9.2], r: [PI / 2, 0, -0.5], color: 0xe8e4d6, ink: 0.6, edge: false });
  // Turkish tea glass on a saucer
  const TEA = [14.2, 10.6];
  K.cyl(1.55, 1.55, 0.16, [TEA[0], DT + 0.09, TEA[1]], { color: 0xe8e2d2, color2: 0xf2eddf, ink: 0.6 }, 18);
  K.add(new THREE.TorusGeometry(1.42, 0.09, 5, 20), { p: [TEA[0], DT + 0.17, TEA[1]], r: [PI / 2, 0, 0], color: 0xc9c1ac, ink: 0.4, edge: false });
  const tulip = [[0, 0], [0.5, 0.02], [0.66, 0.18], [0.5, 0.55], [0.42, 0.8], [0.6, 1.15], [0.66, 1.45], [0.62, 1.62], [0.5, 1.68]];
  const glassPts = tulip.map(([r, y]) => new THREE.Vector2(r, y));
  const teaPts = tulip.map(([r, y]) => new THREE.Vector2(r * 0.9, y * 0.78));
  K.add(new THREE.LatheGeometry(glassPts, 18), { p: [TEA[0], DT + 0.18, TEA[1]], color: 0xdfe4dc, color2: 0xeef2ea, ink: 0.55, edge: false, mottle: 0.3 });
  K.add(new THREE.LatheGeometry(teaPts, 16), { p: [TEA[0], DT + 0.18, TEA[1]], color: 0x8a3520, color2: 0xb0542c, ink: 0, edge: false, mottle: 0.4, glow: 0.12 });
  K.cyl(0.56, 0.56, 0.05, [TEA[0], DT + 1.5, TEA[1]], { color: 0x6a2818, ink: 0.3, edge: false }, 14);
  // chess board at the right end, mid-game
  const CHX = 20.9, CHZ = 11.9, CHR = 0.18;
  K.add(rbox(5.4, 0.34, 5.4, 0.12), { p: [CHX, DT + 0.17, CHZ], r: [0, CHR, 0], color: P.oak, color2: P.oakHi, ink: 0.8, edge: false });
  K.add(G.plane, { p: [CHX, DT + 0.36, CHZ], s: [4.7, 4.7, 1], r: [-PI / 2, 0, CHR], tex: A.board, ink: 0, edge: false, mottle: 0 });
  const chessPiece = (x, z, tall, kind, col) => {
    const px = CHX + x * Math.cos(CHR) + z * Math.sin(CHR), pz = CHZ - x * Math.sin(CHR) + z * Math.cos(CHR);
    K.cyl(0.34, 0.3, 0.18, [px, DT + 0.46, pz], { color: col, ink: 0.4, edge: false }, 10);
    K.cyl(0.22, 0.17, tall * 0.55, [px, DT + 0.55 + tall * 0.28, pz], { color: col, color2: tintHex(col, 1.1), ink: 0.5, edge: false }, 10);
    if (kind === 'rook') K.box(0.52, 0.42, 0.52, [px, DT + 0.72 + tall * 0.56, pz], { color: col, ink: 0.5, edge: false });
    else if (kind === 'knight') K.add(new THREE.ConeGeometry(0.24, tall * 0.5, 5), { p: [px, DT + 0.9, pz], r: [0, 0.5, 0.4], color: col, ink: 0.5, edge: false });
    else K.sphere(0.24, [px, DT + 0.7 + tall * 0.56, pz], { color: col, ink: 0.5, edge: false });
  };
  const cw = 0xefe8d4, cb = 0x3a2e28;
  [[-1.2, -1.2, 0.7, 'pawn', cb], [0.6, -1.4, 1.3, 'rook', cb], [1.6, 0.4, 1.4, 'knight', cw], [-0.8, 0.8, 1.5, 'rook', cw],
   [0.2, 1.3, 0.7, 'pawn', cw], [1.2, -0.5, 0.7, 'pawn', cb], [-1.5, 0.3, 1.1, 'pawn', cw], [0.8, 1.5, 0.7, 'pawn', cb]].forEach(([x, z, t, k, c]) => chessPiece(x, z, t, k, c));
  // coiled cable from the monitor down, and the keyboard lead
  const coil = (cx, cy, cz) => {
    let prev = null;
    for (let i = 0; i <= 54; i++) {
      const u = i / 54, a = u * TAU * 2.6, r = 0.95 - u * 0.25;
      const q = [cx + Math.cos(a) * r, cy + Math.sin(a) * 0.05, cz + u * 2.2 + Math.sin(a) * r * 0.35];
      if (prev) K.line(prev, q, 0x23232a);
      prev = q;
    }
    K.line([cx + 0.9, cy, cz], [CX + 3.4, DT + 0.2, CZ + 1.4], 0x23232a);
  };
  coil(12.6, DT + 0.25, 11.1);
  wire(K, [KBX + 4.4, DT + 0.3, KBZ - 1.2], [CX + 2.6, DT + 0.4, CZ + 2.0], 0.6, 0x23232a, 0, 0);
  // a folded cloth under the lamp base and a stray ruler
  K.add(rbox(4.6, 0.12, 3.4, 0.2), { p: [17.8, DT + 0.08, 9.3], r: [0, 0.15, 0], color: 0x50645a, color2: 0x60786a, ink: 0.6, edge: false });
  K.box(0.45, 0.16, 6.0, [5.4, DT + 0.15, 13.9], { color: 0x9a8a5a, ink: 0.4, edge: false, r: [0, 0.22, 0] });

  /* ---------- anglepoise lamp ---------- */
  const LX = 17.9, LZ = 9.1;
  K.cyl(1.85, 1.7, 0.36, [LX, DT + 0.26, LZ], { color: 0x2e3430, ink: 0.8 }, 16);
  K.cyl(0.62, 0.5, 0.5, [LX, DT + 0.66, LZ], { color: 0x3a423c, ink: 0.6, edge: false }, 10);
  K.sphere(0.42, [LX - 0.15, DT + 1.0, LZ], { color: 0x4a544c, ink: 0.6, edge: false });
  K.limb([LX - 0.15, DT + 1.0, LZ], [LX + 1.3, DT + 4.9, LZ - 0.2], 0.19, 0.16, { color: 0x5a645a, ink: 0.6, edge: false }, 6);
  K.sphere(0.34, [LX + 1.3, DT + 4.9, LZ - 0.2], { color: 0x4a544c, ink: 0.6, edge: false });
  K.limb([LX + 1.3, DT + 4.9, LZ - 0.2], [LX - 1.1, DT + 7.9, LZ + 0.4], 0.15, 0.13, { color: 0x5a645a, ink: 0.6, edge: false }, 6);
  K.sphere(0.3, [LX - 1.1, DT + 7.9, LZ + 0.4], { color: 0x4a544c, ink: 0.6, edge: false });
  const SHX = LX - 1.5, SHY = DT + 8.4, SHZ = LZ + 0.7, SHR = [-0.14, 0, -0.22];
  // every shade part is placed along the shade's own axis, so hood, lip, opening, bulb and light cone stay coaxial
  const shQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(...SHR));
  const shAx = new THREE.Vector3(0, -1, 0).applyQuaternion(shQ); // out of the mouth
  const along = (d) => [SHX + shAx.x * d, SHY + shAx.y * d, SHZ + shAx.z * d];
  const mouthE = new THREE.Euler().setFromQuaternion(shQ.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), PI / 2)));
  const mouthR = [mouthE.x, mouthE.y, mouthE.z];
  // hood, the collar it hangs from, and a rolled lip at the mouth
  K.add(cylGeo(1.9, 0.62, 2.2, 24), { p: [SHX, SHY, SHZ], r: SHR, color: P.birch, color2: tintHex(P.birch, 1.14), ink: 0.95, mottle: 0.5, edge: false });
  K.add(cylGeo(0.4, 0.4, 0.55, 12), { p: along(-1.32), r: SHR, color: 0x4a544c, ink: 0.6, edge: false });
  K.add(new THREE.TorusGeometry(1.9, 0.08, 6, 28), { p: along(1.1), r: mouthR, color: tintHex(P.birch, 0.72), ink: 0.5, edge: false });
  // the lit opening, the bulb just inside it
  K.add(new THREE.CircleGeometry(1.84, 28), { p: along(1.13), r: mouthR, color: 0xfff2cc, ink: 0, edge: false, glow: 1.6 * P.lamp });
  K.sphere(0.46, along(0.78), { color: 0xfff6d8, glow: 2.2 * P.lamp, ink: 0.3, edge: false });
  // the upper arm meets the collar from behind
  K.limb([LX - 1.1, DT + 7.9, LZ + 0.4], along(-1.32), 0.11, 0.11, { color: 0x5a645a, ink: 0.6, edge: false }, 6);
  // balance springs running beside both arms
  K.limb([LX + 0.2, DT + 1.5, LZ + 0.32], [LX + 1.25, DT + 4.3, LZ + 0.1], 0.075, 0.075, { color: 0x2e3430, ink: 0.4, edge: false }, 5);
  K.limb([LX + 0.95, DT + 5.3, LZ + 0.12], [LX - 0.75, DT + 7.5, LZ + 0.5], 0.065, 0.065, { color: 0x2e3430, ink: 0.4, edge: false }, 5);

  /* ---------- outside: dark pines and one gold birch ---------- */
  const treeCol = P.pine, tr = rng(818);
  // near stand
  for (const [tx, tz, th] of [[-18, -30, 27], [-7, -34, 31], [4, -28, 24], [16, -33, 30], [27, -30, 26], [37, -35, 29]]) conifer(K, tx, tz, th, treeCol, tr);
  // the birch, in front of the pines
  birch(K, 15.4, -27, 31, P.birch, 71);
  birch(K, 5.2, -41, 22, tintHex(P.birch, 0.9), 113);
  // middle and far layers, fading through the fog
  for (const [tx, tz, th] of [[-32, -58, 40], [-14, -62, 36], [2, -56, 42], [20, -64, 38], [38, -57, 43], [54, -63, 37]]) conifer(K, tx, tz, th, tintHex(treeCol, 0.86), tr);
  for (const [tx, tz, th] of [[-48, -100, 52], [-20, -112, 48], [8, -104, 55], [34, -116, 50], [60, -106, 54], [-70, -108, 46]]) conifer(K, tx, tz, th, tintHex(treeCol, 0.74), tr);

  // a moss felt mat under the keyboard
  K.add(rbox(12.6, 0.08, 4.8, 0.18), { p: [8.6, DT + 0.05, 12.5], color: 0x3a5444, color2: 0x46624e, ink: 0.5, edge: false });
  // ceiling beams
  for (const bz of [-1, 8, 17, 26]) K.box(96, 0.7, 0.85, [5, 27.0, bz], { color: P.oakLo, color2: P.oak, ink: 0.7, mottle: 1, edge: false });
  const room = K.build(mats); scene.add(room);

  /* ---------- the CRT screen (own draw: it scrolls) ---------- */
  const sheet = codeSheet(low);
  const screenMat = new THREE.ShaderMaterial({
    uniforms: { uTex: { value: sheet }, uTime: look.uTime, uK: { value: P.screen } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uTex; uniform float uTime, uK; varying vec2 vUv;
      void main(){
        vec2 uv = vec2(vUv.x, fract(vUv.y * .78 + uTime * .019));
        vec3 t = texture2D(uTex, uv).rgb;
        float scan = .93 + .07 * sin(vUv.y * 760.);
        vec2 c = (vUv - .5) * vec2(1.02, 1.2);
        float vig = 1. - .42 * smoothstep(.18, .62, length(c));
        float cy = .305 + .009 * sin(uTime * 1.1);
        float cur = step(.155, vUv.x) * step(vUv.x, .196) * step(cy, vUv.y) * step(vUv.y, cy + .024);
        cur *= step(.45, fract(uTime * .82 + .52));
        vec3 col = t * (1.22 * uK) * scan * vig + vec3(.34, 1., .46) * cur * .95;
        col += vec3(.5, .8, .6) * .035 * smoothstep(.0, .32, vUv.x) * (1. - smoothstep(.3, .75, vUv.x)) * smoothstep(.55, 1., vUv.y);
        gl_FragColor = vec4(col, 1.);
      }`
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 5.2), screenMat);
  screen.position.set(...scr); screen.rotation.y = CR; screen.renderOrder = 1;
  scene.add(screen);

  /* ---------- steam over the tea ---------- */
  const steam = smokeMesh(1.2, 4.2, 0xf2ecdc, ctx);
  steam.position.set(TEA[0], DT + 3.4, TEA[1]); scene.add(steam);

  /* ---------- light: window sheet on the desk, lamp cone and pools, screen glow, a blinking pilot lamp ---------- */
  const addGlow = (m) => { m.material.blending = THREE.AdditiveBlending; return m; };
  const radial = (c0, c1) => (x, w, h) => { const g = x.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); g.addColorStop(0, c0); g.addColorStop(1, c1); x.fillStyle = g; x.fillRect(0, 0, w, h); };
  const windowPatch = addGlow(patchMesh(384, 256, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) {
      const cw = w / 3, ch = h / 2, cx = cw * (i + 0.5), cy = ch * (j + 0.5);
      const g = x.createRadialGradient(cx, cy, 2, cx, cy, cw * 0.52);
      g.addColorStop(0, P.warmGlass); g.addColorStop(0.75, P.warmGlass.replace(/[\d.]+\)$/, '0.045)')); g.addColorStop(1, 'rgba(255,240,210,0)');
      x.fillStyle = g; x.fillRect(i * cw, j * ch, cw, ch);
    }
    x.globalCompositeOperation = 'destination-out'; x.fillStyle = 'rgba(0,0,0,.55)';
    for (let i = 1; i < 3; i++) x.fillRect(i * w / 3 - 3, 0, 6, h);
    x.fillRect(0, h / 2 - 3, w, 6);
  }, 24, 12));
  windowPatch.rotation.x = -PI / 2; windowPatch.position.set(5, DT + 0.05, 10.2); windowPatch.renderOrder = 8; scene.add(windowPatch);

  // the lamp's cone, a volume of warm air from shade to desk
  const coneGeo = new THREE.ConeGeometry(3.5, 7.6, 22, 1, true);
  coneGeo.translate(0, -3.8, 0);
  const coneMat = new THREE.ShaderMaterial({
    uniforms: { uK: { value: 0.22 * P.lamp }, uTime: look.uTime, uCol: { value: v3(0xffc882) } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec3 vN, vW; varying float vT;
      void main(){ vT = clamp(-position.y / 7.6, 0., 1.); vec4 wp = modelMatrix * vec4(position, 1.); vW = wp.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `uniform float uK, uTime; uniform vec3 uCol; varying vec3 vN, vW; varying float vT;
      void main(){
        float rim = 1. - abs(dot(normalize(vN), normalize(cameraPosition - vW)));
        float a = uK * pow(rim, 1.7) * (1. - .5 * vT) * smoothstep(0., .16, vT) * (1. - smoothstep(.9, 1., vT));
        gl_FragColor = vec4(uCol, a);
      }`
  });
  const cone = new THREE.Mesh(coneGeo, coneMat);
  const apex = new THREE.Vector3(...along(1.0));
  const dir = shAx.clone();
  cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
  cone.position.copy(apex); cone.renderOrder = 9; cone.frustumCulled = false; scene.add(cone);
  const lampPool = addGlow(patchMesh(256, 256, radial('rgba(255,198,120,.34)', 'rgba(255,198,120,0)'), 18, 12));
  lampPool.rotation.x = -PI / 2; lampPool.position.set(15.2, DT + 0.07, 11.4); lampPool.renderOrder = 9; scene.add(lampPool);
  const shadeHalo = addGlow(patchMesh(256, 256, radial('rgba(255,214,150,.26)', 'rgba(255,214,150,0)'), 8, 8));
  shadeHalo.position.set(...along(1.4)); shadeHalo.renderOrder = 9; scene.add(shadeHalo);
  // the CRT's green spill on the keyboard side at night
  const crtPool = addGlow(patchMesh(256, 256, radial('rgba(110,240,150,.26)', 'rgba(110,240,150,0)'), 15, 8));
  crtPool.rotation.x = -PI / 2; crtPool.position.set(8.0, DT + 0.07, 12.4); crtPool.renderOrder = 9; scene.add(crtPool);
  crtPool.visible = P.screen > 0.5;
  // the middle lamp of the control box blinks
  const blink = addGlow(patchMesh(64, 64, radial('rgba(255,90,60,.95)', 'rgba(255,90,60,0)'), 1.5, 1.5));
  blink.position.set(21.7, 13.0, -2.45); blink.renderOrder = 9; scene.add(blink);

  /* ---------- dust in the window light ---------- */
  const N = low ? 26 : 70, pg = new THREE.BufferGeometry(), dpos = new Float32Array(N * 3), dsd = new Float32Array(N * 3), r5 = rng(77);
  for (let i = 0; i < N; i++) { dpos.set([r5(), r5(), r5()], i * 3); dsd.set([r5(), r5(), r5()], i * 3); }
  pg.setAttribute('position', new THREE.BufferAttribute(dpos, 3)); pg.setAttribute('aSeed', new THREE.BufferAttribute(dsd, 3));
  const dust = new THREE.Points(pg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: look.uTime, uPt: { value: 3 }, uK: { value: P.dust } },
    vertexShader: `uniform float uTime, uPt; attribute vec3 aSeed; varying float vA;
      void main(){ vec3 p = position;
        vec3 w = vec3(-6. + p.x * 28. + sin(uTime * .14 + aSeed.y * 6.) * .7, 8.5 + fract(p.y - uTime * .006 * (.4 + aSeed.x)) * 11.5, 1. + p.z * 12. + cos(uTime * .11 + aSeed.z * 6.) * .7);
        vec4 mv = viewMatrix * vec4(w, 1.); gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(uPt * (.5 + aSeed.y) * 24. / max(1., -mv.z) * 3., 1.2, 4.2); vA = .2 + .6 * aSeed.z; }`,
    fragmentShader: `uniform float uK; varying float vA; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(1., .92, .74, vA * uK * (1. - smoothstep(.05, .5, d))); }`
  }));
  dust.frustumCulled = false; dust.renderOrder = 9; scene.add(dust);
  dust.visible = P.dust > 0.05;

  /* ---------- rain on the glass, night ---------- */
  if (P.rain) {
    const glass = rainPlane(30, 12.6, RAIN_GLASS, [30, 12.6], ctx, 7);
    glass.position.set(7, (WY0 + WY1) / 2, -3.72); scene.add(glass);
    const fall = rainPlane(100, 60, RAIN_FALL, [1, 1], ctx, 6);
    fall.position.set(7, 22, -28); scene.add(fall);
  }

  /* ---------- framing ---------- */
  function resize(aspect) {
    const tall = aspect < 1.2;
    camera.aspect = aspect;
    if (tall) {
      camera.position.set(11.4, 12.6, 29.5);
      camera.fov = 56;
      camera.lookAt(9.6, 11.8, -4);
    } else if (aspect >= 2.4) {
      // wide page band: CRT centred, key objects kept in the upper 75 percent
      camera.position.set(20, 14.5, 36);
      camera.fov = 2 * Math.atan((30 / aspect) / 41.8) * 180 / PI;
      camera.lookAt(0, 11.3, -4);
    } else {
      camera.position.set(20, 14.5, 36);
      camera.fov = 2 * Math.atan((30 / aspect) / 41.8) * 180 / PI;
      camera.lookAt(5, 8.4, -4);
    }
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  }

  const lampK = P.lamp;
  function update(dt, t) {
    const breathe = 0.9 + 0.1 * Math.sin(t * 1.15);
    coneMat.uniforms.uK.value = 0.22 * lampK * breathe;
    lampPool.material.uniforms.uOp.value = (0.55 + 0.45 * lampK) * breathe;
    shadeHalo.material.uniforms.uOp.value = (0.35 + 0.65 * lampK) * (0.95 + 0.05 * Math.sin(t * 2.1));
    const ph = (t * 0.42) % 1;
    blink.material.uniforms.uOp.value = ph < 0.56 ? 0.95 : 0.12;
    crtPool.material.uniforms.uOp.value = 0.55 + 0.18 * Math.sin(t * 1.7);
  }

  return {
    scene, camera, resize, update, pivot: [7, 11.2, -1],
    dispose() { tex.dispose(); sheet.dispose(); pg.dispose(); }
  };
}

register('study', {
  look: 'ink', default: 'day', variants: STUDY, make: study,
  clear: (P) => P.clear, grade: (P) => P.grade
});
