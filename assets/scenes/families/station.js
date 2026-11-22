/* station: a small rural fuel stop in a snowstorm. A long low shop and workshop of corrugated metal, tan brick and weathered
   blue sheeting; two retro pumps on a concrete island with red bollards; bare cottonwoods fading into the white; snow that
   falls and blows sideways. dawn, day, night. An ink-look family for ink.js; scenes.js loads this module only when mounted.
   Unit: 1 = 1 metre. The building's front wall is the plane z = 0 and its left end is x = 0; the island is at z = 6, the
   camera about 46 m in front of the island. The signs are in Turkish: SERVİS, MADENİ YAĞ / SATILIR. */
/* the ink kit: scenes.js puts the module on globalThis.YE_INK before it imports a family, so a versioned
   ink.js URL and this file share one instance */
const {
  THREE, TAU, rng, css, Kit, Atlas, G, cylGeo, inkMats, tint, wire, register
} = globalThis.YE_INK;

const PI = Math.PI;
const hexv = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];

/* ---------- palettes: light, fog and snow change; the objects keep their own colours ---------- */
const STATION = {
  dawn: {
    ink: 0x2c2640, clear: 0xf3d8d0, fog: 0xf3d8d0, fogNear: 60, fogFar: 205,
    light: 0xffe2cb, shade: 0x8e9bc9, lightDir: [-0.6, 0.38, 0.7], glow: 0.6, rust: 0x9a5a3c, snowCol: 0xfff0e8,
    skyTop: 0xd3cfe3, skyMid: 0xecd2d2, skyHor: 0xf3d8d0,
    ground: 0xfcf2ee, tree: 0x8a7d86, lit: 1, lamp: 0.55, veil: 0xf3d8d0, veilOp: 0.42,
    flake: 0xfffaf6, rim: 0xb7a8c6, flakeA: 0.95, warm: 0xffd49c,
    grade: { paper: 0xf4e4d8, grain: 0.045, vig: 0.4, inkK: 1.05 }
  },
  day: {
    ink: 0x1f2c42, clear: 0xe9eef3, fog: 0xe9eef3, fogNear: 60, fogFar: 205,
    light: 0xfbfdff, shade: 0xa4b5cf, lightDir: [-0.45, 0.5, 0.74], glow: 0, rust: 0x8a4c30, snowCol: 0xffffff,
    skyTop: 0xdce4ec, skyMid: 0xe6ecf1, skyHor: 0xe9eef3,
    ground: 0xfbfcfe, tree: 0x7b726c, lit: 0, lamp: 0, veil: 0xe9eef3, veilOp: 0.4,
    flake: 0xffffff, rim: 0xa9b8cd, flakeA: 1, warm: 0xffffff,
    grade: { paper: 0xf4f2ec, grain: 0.045, vig: 0.35, inkK: 1.05 }
  },
  night: {
    ink: 0x050918, clear: 0x15244a, fog: 0x15244a, fogNear: 45, fogFar: 160,
    light: 0x7388c4, shade: 0x27346c, lightDir: [-0.3, 0.55, 0.78], glow: 1, rust: 0x5a3a2c, snowCol: 0xd2deff,
    skyTop: 0x0b1432, skyMid: 0x132250, skyHor: 0x1c2f5e,
    ground: 0xf4f7ff, tree: 0x1b2744, lit: 1, lamp: 1, veil: 0x172858, veilOp: 0.46,
    flake: 0xa9bcee, rim: 0x2a3a70, flakeA: 0.7, warm: 0xffdc9a,
    grade: { paper: 0xe4e2ea, grain: 0.055, vig: 0.55, inkK: 1.0 }
  }
};

/* the objects: the same in every variant, the light does the rest */
const C = {
  white: 0xeeede8, whiteLo: 0xdcdcd6, trim: 0xf4f3ee, skyBand: 0xb6d1ea, disc: 0xe6402a, navy: 0x2b5f95,
  brick: 0xc6a47a, blue: 0x1f5f95, garage: 0xf1eee5, concrete: 0xc9c3b6, island: 0xcfc9bc,
  pumpRed: 0xd8222a, pumpWhite: 0xeceae3, rubber: 0x181a1e, steel: 0x8e959d, dark: 0x2a2d33,
  machine: 0x2a181b, wood: 0x6b5644, plate: 0x6d747d
};
const FONT = '"Bricolage Grotesque", "Liberation Sans", "Helvetica Neue", Arial, sans-serif';

/* the fog-and-snow noise used by the sky, the veils and the flakes */
const NOISE = /* glsl */`
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 3; i++) { s += a * vn(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
`;
const TRI = () => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  return g;
};

/* the sky reads its direction through the camera's own projection, so the frustum shift that places the forecourt in the
   frame (see resize) does not slide the horizon */
function skyDome(ctx, P) {
  const U = {
    uTop: { value: new THREE.Vector3(...hexv(P.skyTop)) }, uMid: { value: new THREE.Vector3(...hexv(P.skyMid)) },
    uHor: { value: new THREE.Vector3(...hexv(P.skyHor)) }, uInvProj: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Matrix4() },
    uTime: ctx.look.uTime
  };
  const mesh = new THREE.Mesh(TRI(), new THREE.ShaderMaterial({
    uniforms: U, depthWrite: false, depthTest: true,
    vertexShader: 'varying vec2 vN; void main(){ vN = position.xy; gl_Position = vec4(position.xy, 1., 1.); }',
    fragmentShader: `uniform vec3 uTop, uMid, uHor; uniform mat4 uInvProj, uCam; uniform float uTime; varying vec2 vN; ${NOISE}
      void main(){
        vec4 v = uInvProj * vec4(vN, 1., 1.);
        vec3 d = normalize((uCam * vec4(normalize(v.xyz / v.w), 0.)).xyz);
        float h = clamp(d.y, 0., 1.);
        vec3 c = mix(uHor, uMid, smoothstep(0., .22, h));
        c = mix(c, uTop, smoothstep(.12, .8, h));
        vec2 q = d.xz / (max(d.y, 0.) + .35);
        c *= 1. + (fbm(vec2(q.x * 1.1 - uTime * .012, q.y * 4.)) - .5) * .1;
        gl_FragColor = vec4(c, 1.);
      }`
  }));
  mesh.onBeforeRender = (r, s, cam) => { U.uInvProj.value.copy(cam.projectionMatrixInverse); U.uCam.value.copy(cam.matrixWorld); };
  mesh.frustumCulled = false; mesh.renderOrder = 10;
  return mesh;
}

/* a standing plane of drifting fog: thick near the ground, thinning upward, moving with the wind */
function veil(ctx, o) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: ctx.look.uTime, uCol: { value: new THREE.Vector3(...hexv(o.col)) }, uOp: { value: o.op },
      uY: { value: new THREE.Vector2(o.y0, o.y1) }, uN: { value: new THREE.Vector3(o.nx, o.ny, o.speed) }
    },
    transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uTime, uOp; uniform vec3 uCol, uN; uniform vec2 uY; varying vec3 vW; ${NOISE}
      void main(){
        float n = fbm(vec2(vW.x * uN.x - uTime * uN.z, vW.y * uN.y + 3.));
        float a = uOp * (1. - smoothstep(uY.x, uY.y, vW.y)) * (.6 + 1.1 * (n - .35));
        gl_FragColor = vec4(uCol, clamp(a, 0., 1.));
      }`
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(o.w, o.h), mat);
  m.position.set(o.x ?? 0, o.h / 2 + (o.yb ?? 0), o.z); m.frustumCulled = false; m.renderOrder = o.order;
  return m;
}

/* falling and blown snow: round dots with a thin cool rim so they read on white, brighter and warm near the lamps */
function snowfall(ctx, P, n, cen, box, lamps) {
  const r = rng(515), seed = new Float32Array(n * 3);
  for (let i = 0; i < seed.length; i++) seed[i] = r();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));
  const L = lamps.map((l) => new THREE.Vector4(l[0], l[1], l[2], P.lamp * l[3]));
  while (L.length < 4) L.push(new THREE.Vector4(0, 0, 0, 0));
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: ctx.look.uTime, uPx: ctx.look.uPx, uCen: { value: new THREE.Vector3(...cen) }, uBox: { value: new THREE.Vector3(...box) },
      uCol: { value: new THREE.Vector3(...hexv(P.flake)) }, uRim: { value: new THREE.Vector3(...hexv(P.rim)) }, uWarm: { value: new THREE.Vector3(...hexv(P.warm)) },
      uA: { value: P.flakeA }, uL: { value: L }
    },
    transparent: true, depthWrite: false,
    vertexShader: `uniform float uTime, uPx; uniform vec3 uCen, uBox; uniform vec4 uL[4]; attribute vec3 aSeed; varying float vA, vLit;
      void main(){
        float sp = .7 + .6 * fract(aSeed.x * 91.7 + aSeed.y * 13.1);
        vec3 u = vec3(fract(aSeed.x + uTime * 3.4 * sp / uBox.x), fract(aSeed.y - uTime * 1.25 * sp / uBox.y), aSeed.z);
        vec3 p = vec3(uCen.x + (u.x - .5) * uBox.x, u.y * uBox.y, uCen.z + (u.z - .5) * uBox.z);
        p.x += sin(uTime * 1.3 + aSeed.y * 40.) * .3; p.z += cos(uTime * 1.1 + aSeed.x * 40.) * .25;
        vec4 mv = viewMatrix * vec4(p, 1.);
        float depth = -mv.z;
        float wsz = .06 + .1 * fract(aSeed.z * 37.7);
        float px = wsz / (uPx * max(depth, 1.));
        gl_PointSize = clamp(px, 1.4, 9.);
        float edge = smoothstep(0., .07, u.x) * smoothstep(1., .93, u.x) * smoothstep(0., .05, u.y) * smoothstep(1., .85, u.y);
        vA = edge * clamp(px / 3., .4, 1.) * smoothstep(11., 18., depth);
        float lit = 0.;
        for (int i = 0; i < 4; i++) { vec3 d = p - uL[i].xyz; lit += uL[i].w * exp(-dot(d, d) / 30.); }
        vLit = clamp(lit, 0., 1.);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform vec3 uCol, uRim, uWarm; uniform float uA; varying float vA, vLit;
      void main(){
        float d = length(gl_PointCoord - .5);
        float core = 1. - smoothstep(.2, .36, d);
        float rim = smoothstep(.26, .38, d) * (1. - smoothstep(.4, .5, d));
        vec3 c = mix(uCol, uWarm, vLit);
        c = mix(c, uRim, rim * (1. - vLit) * .9);
        float a = (core + rim * .75) * vA * uA * mix(1., 1.5, vLit);
        gl_FragColor = vec4(c, clamp(a, 0., 1.));
      }`
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 8;
  return pts;
}

/* soft light on the snow and haloes round the lamps: one additive mesh of painted-gradient quads */
function lightMesh(ctx, quads) {
  const pos = [], uv = [], tn = [], idx = [];
  quads.forEach((q, i) => {
    const [cx, cy, cz] = q.c, hw = q.w / 2, hh = q.h / 2;
    const c = q.ground ? [[cx - hw, cy, cz + hh], [cx + hw, cy, cz + hh], [cx + hw, cy, cz - hh], [cx - hw, cy, cz - hh]]
      : [[cx - hw, cy - hh, cz], [cx + hw, cy - hh, cz], [cx + hw, cy + hh, cz], [cx - hw, cy + hh, cz]];
    c.forEach((p, k) => { pos.push(...p); uv.push(k === 1 || k === 2 ? 1 : 0, k >= 2 ? 1 : 0); tn.push(...q.rgb, q.a); });
    idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
  geo.setAttribute('aTint', new THREE.BufferAttribute(new Float32Array(tn), 4));
  geo.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uK: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec4 aTint; varying vec4 vT; varying vec2 vUv; void main(){ vT = aTint; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uK; varying vec4 vT; varying vec2 vUv;
      void main(){ float d = length(vUv - .5) * 2.; float a = pow(1. - smoothstep(0., 1., d), 1.8) * vT.a * uK; gl_FragColor = vec4(vT.rgb, a); }`
  });
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 5;
  return m;
}

/* a tall bare cottonwood: a short bole, upswept primaries, then four more generations of limb and a haze of twigs.
   The first generations are tubes, the rest hairlines that the fog eats. */
function lacyTree(K, x, z, H, seed, col, o = {}) {
  const r = rng(seed), lean = o.lean ?? 0, maxD = o.depth ?? 6;
  const tr = H * (o.trunk ?? 0.3);
  const a = [x, 0, z], b = [x + lean * 0.4, tr * 0.55, z + (r() - 0.5) * 0.3], c = [x + lean, tr, z + (r() - 0.5) * 0.4];
  const tube = { color: col, ink: 0, mottle: 0.15, edge: false };
  K.limb(a, b, H * 0.021, H * 0.0165, tube, 6);
  K.limb(b, c, H * 0.0165, H * 0.013, tube, 6);
  const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const grow = (p, dir, len, rad, d) => {
    const e = [p[0] + dir[0] * len, p[1] + dir[1] * len, p[2] + dir[2] * len];
    if (d <= 3) K.limb(p, e, rad, rad * 0.72, tube, 5); else K.line(p, e, col);
    if (d >= maxD || len < H * 0.012) return;
    const kids = d < 2 ? 3 : (r() < 0.5 ? 3 : 2);
    for (let i = 0; i < kids; i++) {
      const t = 0.35 + 0.65 * (i + r() * 0.6) / kids;
      const q = [p[0] + (e[0] - p[0]) * t, p[1] + (e[1] - p[1]) * t, p[2] + (e[2] - p[2]) * t];
      const n = norm([dir[0] * 0.6 + (r() - 0.5) * 1.3, dir[1] * 0.55 + 0.34 + r() * 0.2, dir[2] * 0.6 + (r() - 0.5) * 1.3]);
      grow(q, n, len * (0.62 + r() * 0.22), rad * 0.62, d + 1);
    }
  };
  const n = o.limbs ?? 7;
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1), az = i * 2.399 + r() * 0.6, el = 0.2 + (1 - f) * 0.45 + r() * 0.18;
    const s = [b[0] + (c[0] - b[0]) * (0.3 + 0.7 * f), b[1] + (c[1] - b[1]) * (0.3 + 0.7 * f), b[2] + (c[2] - b[2]) * (0.3 + 0.7 * f)];
    grow(s, norm([Math.sin(el) * Math.cos(az), Math.cos(el), Math.sin(el) * Math.sin(az)]), H * (0.3 - 0.07 * f + r() * 0.05), H * 0.0115, 1);
  }
  grow(c, norm([lean * 0.05, 1, 0.04]), H * 0.44, H * 0.012, 1);
}

/* a low bare shrub: a tangle of thin stems from one root, snow on the lower ones */
function shrub(K, x, z, s, col, seed) {
  const r = rng(seed);
  for (let i = 0; i < 12; i++) {
    const az = r() * TAU, tilt = 0.25 + r() * 0.7, len = s * (0.55 + r() * 0.5);
    const e = [x + Math.sin(tilt) * Math.cos(az) * len, Math.cos(tilt) * len, z + Math.sin(tilt) * Math.sin(az) * len * 0.8];
    K.limb([x, 0, z], e, s * 0.02, s * 0.01, { color: col, ink: 0, edge: false, mottle: 0.2 }, 4);
    for (let k = 0; k < 5; k++) {
      const t = 0.35 + r() * 0.6, p = [x + (e[0] - x) * t, e[1] * t, z + (e[2] - z) * t], a2 = r() * TAU, l2 = len * (0.2 + r() * 0.35);
      const q = [p[0] + Math.cos(a2) * l2, p[1] + l2 * (0.1 + r() * 0.8), p[2] + Math.sin(a2) * l2 * 0.8];
      K.line(p, q, col);
      for (let j = 0; j < 2; j++) K.line(q, [q[0] + (r() - 0.5) * l2, q[1] + r() * l2 * 0.6, q[2] + (r() - 0.5) * l2], col);
    }
  }
}

/* a window or door opening: four bars around (x0..x1, y0..y1) */
function frame(K, x0, x1, y0, y1, t, zc, depth, color, o = {}) {
  const w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, op = { color, ink: 0.7, snow: 1, ...o };
  K.box(t, h + 2 * t, depth, [x0 - t / 2, cy, zc], op);
  K.box(t, h + 2 * t, depth, [x1 + t / 2, cy, zc], op);
  K.box(w, t, depth, [cx, y1 + t / 2, zc], op);
  K.box(w, t, depth, [cx, y0 - t / 2, zc], { ...op, snow: 0.4 });
}
const flat = (K, rect, p, s, o = {}) => K.add(o.geo || G.plane, { p, s: [s[0], s[1], 1], r: o.r, tex: rect, ink: 0, edge: false, mottle: 0, color: o.color, glow: o.glow, flick: o.flick });
const skin = (K, x0, x1, y0, y1, z0, z1, rect, o = {}) =>
  K.box(x1 - x0, y1 - y0, z1 - z0, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], { tex: rect, ink: 0, edge: false, mottle: 0.15, ...o });

function station(ctx) {
  const { P, low, look } = ctx;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1.6, 10, 900);
  const q = low ? 0.5 : 1, lit = P.lit > 0.5;
  const atlas = new Atlas(low ? 1024 : 2048), tex = atlas.texture();
  const mats = inkMats(ctx, tex);
  const ran = rng(4242);
  const PIV = [3, 1.4, 6];
  let gone = false;

  /* ---------- atlas: every sign, skin and pane is drawn here once ---------- */
  const S = (n) => Math.max(8, Math.round(n * q));
  const R = {
    fascia: atlas.alloc(S(1240), S(88)), brick: atlas.alloc(S(680), S(244)), blue: atlas.alloc(S(530), S(326)),
    blueR: atlas.alloc(S(440), S(250)), whiteLo: atlas.alloc(S(320), S(62)), end: atlas.alloc(S(540), S(268)),
    garage: atlas.alloc(S(300), S(310)), door: atlas.alloc(S(170), S(390)), winA: atlas.alloc(S(256), S(200)),
    winB: atlas.alloc(S(256), S(190)), shopDoor: atlas.alloc(S(170), S(330)), vend: atlas.alloc(S(200), S(390)),
    plate: atlas.alloc(S(360), S(196)), service: atlas.alloc(S(520), S(128)), dial: atlas.alloc(S(170), S(170)),
    disc: atlas.alloc(S(190), S(190)), flag: atlas.alloc(S(384), S(256)), endWin: atlas.alloc(S(150), S(104))
  };
  const ax = atlas.x;
  const paint = (rect, dw, dh, fn) => {
    ax.save(); ax.beginPath(); ax.rect(rect.x, rect.y, rect.w, rect.h); ax.clip();
    ax.clearRect(rect.x, rect.y, rect.w, rect.h);
    ax.translate(rect.x, rect.y); ax.scale(rect.w / dw, rect.h / dh);
    fn(ax, dw, dh); ax.restore();
  };
  const ribs = (x, w, h, pitch, base, hi, lo) => {
    x.fillStyle = base; x.fillRect(0, 0, w, h);
    for (let px = 0; px < w; px += pitch) {
      x.fillStyle = hi; x.fillRect(px, 0, pitch * 0.4, h);
      x.fillStyle = lo; x.fillRect(px + pitch * 0.58, 0, pitch * 0.3, h);
    }
  };
  const streaks = (x, w, h, n, rgba, seed, maxLen = 0.6) => {
    const r = rng(seed);
    for (let i = 0; i < n; i++) { x.fillStyle = rgba.replace('A', (0.05 + r() * 0.12).toFixed(3)); x.fillRect(r() * w, r() * h * 0.5, 1 + r() * 3, h * (0.15 + r() * maxLen)); }
  };
  const letters = (x, str, cx, cy, fs, fill, o = {}) => {
    x.font = `${o.weight || 800} ${fs}px ${FONT}`; x.textBaseline = 'middle'; x.textAlign = 'center';
    const gap = fs * (o.gap ?? 0.07), chars = [...str], ws = chars.map((c) => x.measureText(c).width + gap);
    const tot = ws.reduce((a, b) => a + b, 0) - gap, r = rng(o.seed || 7);
    let cur = cx - tot / 2;
    chars.forEach((c, i) => {
      x.save(); x.translate(cur + ws[i] / 2 - gap / 2 + (r() - 0.5) * fs * 0.03, cy + (r() - 0.5) * fs * 0.05); x.rotate((r() - 0.5) * 0.045);
      if (o.shadow) { x.fillStyle = o.shadow; x.fillText(c, fs * 0.035, fs * 0.04); }
      x.fillStyle = fill; x.fillText(c, 0, 0); x.restore(); cur += ws[i];
    });
  };
  const fit = (x, str, avail, maxFs, weight = 800) => {
    x.font = `${weight} 100px ${FONT}`;
    const tot = [...str].reduce((a, c) => a + x.measureText(c).width + 7, 0) - 7;
    return Math.min(maxFs, avail / tot * 100);
  };
  const rr = (x, px, py, w, h, rad) => { x.beginPath(); x.roundRect ? x.roundRect(px, py, w, h, rad) : x.rect(px, py, w, h); };

  function drawAll() {
    // white corrugated fascia: 17.2 m of vertical ribs with weathering
    paint(R.fascia, 1240, 88, (x, w, h) => {
      ribs(x, w, h, 14.4, '#efeeea', '#f8f7f4', '#d3d6d8');
      streaks(x, w, h, 70, 'rgba(110,122,134,A)', 11);
      let g = x.createLinearGradient(0, 0, 0, 7); g.addColorStop(0, 'rgba(150,162,178,.35)'); g.addColorStop(1, 'rgba(150,162,178,0)'); x.fillStyle = g; x.fillRect(0, 0, w, 7);
      g = x.createLinearGradient(0, h - 24, 0, h); g.addColorStop(0, 'rgba(120,128,138,0)'); g.addColorStop(1, 'rgba(120,128,138,.3)'); x.fillStyle = g; x.fillRect(0, h - 24, w, 24);
    });
    paint(R.end, 540, 268, (x, w, h) => {
      ribs(x, w, h, 14.4, '#ecebe6', '#f6f5f1', '#d0d3d6');
      streaks(x, w, h, 50, 'rgba(110,122,134,A)', 12);
      const g = x.createLinearGradient(0, h - 40, 0, h); g.addColorStop(0, 'rgba(120,128,138,0)'); g.addColorStop(1, 'rgba(120,128,138,.35)'); x.fillStyle = g; x.fillRect(0, h - 40, w, 40);
    });
    paint(R.whiteLo, 320, 62, (x, w, h) => {
      ribs(x, w, h, 14.4, '#ecebe6', '#f6f5f1', '#cfd2d5');
      streaks(x, w, h, 14, 'rgba(110,122,134,A)', 13, 0.9);
      x.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 18; i++) { x.beginPath(); x.ellipse(i * 19 + 4, h - 2, 11, 5, 0, 0, TAU); x.fill(); }
    });
    // tan brick, running bond, dirt at the foot, snow splash
    paint(R.brick, 680, 244, (x, w, h) => {
      x.fillStyle = '#d9cfbe'; x.fillRect(0, 0, w, h);
      const r = rng(21), pal = ['#c7a679', '#c0a072', '#ceaf84', '#b99869', '#c9ab7e', '#d1b48a'], ch = 16, bl = 46;
      for (let row = 0; row * ch < h; row++) {
        const off = (row % 2) * bl / 2;
        for (let c = -1; c * bl < w + bl; c++) { x.fillStyle = pal[(r() * pal.length) | 0]; x.fillRect(c * bl + off + 1, row * ch + 1, bl - 2, ch - 2); }
      }
      let g = x.createLinearGradient(0, 0, 0, 22); g.addColorStop(0, 'rgba(40,40,60,.3)'); g.addColorStop(1, 'rgba(40,40,60,0)'); x.fillStyle = g; x.fillRect(0, 0, w, 22);
      g = x.createLinearGradient(0, h - 50, 0, h); g.addColorStop(0, 'rgba(90,80,70,0)'); g.addColorStop(1, 'rgba(90,80,70,.42)'); x.fillStyle = g; x.fillRect(0, h - 50, w, 50);
      x.fillStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i < 44; i++) { x.beginPath(); x.ellipse(r() * w, h - r() * 14, 5 + r() * 14, 2 + r() * 4, 0, 0, TAU); x.fill(); }
    });
    // weathered blue sheeting: ribs, peeled paint, rust runs
    const blueSheet = (rect, dw, dh, seed) => paint(rect, dw, dh, (x, w, h) => {
      ribs(x, w, h, 19, '#1d5c92', '#2c6fa9', '#144976');
      const r = rng(seed);
      for (let i = 0; i < 40; i++) {
        const px = r() * w, py = r() * h * 0.8, ww = 2 + r() * 8, hh = 18 + r() * 120, k = r();
        x.fillStyle = k < 0.45 ? `rgba(128,156,182,${0.35 + r() * 0.4})` : k < 0.8 ? `rgba(10,52,86,${0.3 + r() * 0.4})` : `rgba(204,214,220,${0.3 + r() * 0.35})`;
        x.fillRect(px, py, ww, hh);
        if (k > 0.8) { x.fillStyle = `rgba(122,74,48,${0.25 + r() * 0.2})`; x.fillRect(px + ww * 0.3, py + hh, 2 + r() * 3, 20 + r() * 50); }
      }
      streaks(x, w, h, 26, 'rgba(8,36,64,A)', seed + 1, 1);
      const g = x.createLinearGradient(0, h - 36, 0, h); g.addColorStop(0, 'rgba(40,60,80,0)'); g.addColorStop(1, 'rgba(40,60,80,.38)'); x.fillStyle = g; x.fillRect(0, h - 36, w, 36);
    });
    blueSheet(R.blue, 530, 326, 31); blueSheet(R.blueR, 440, 250, 47);
    // sectional garage door: five sections, three small windows in the third
    paint(R.garage, 300, 310, (x, w, h) => {
      x.fillStyle = '#f1eee5'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 5; i++) {
        const y0 = i * 62;
        x.fillStyle = '#c9c5b8'; x.fillRect(0, y0, w, 3);
        x.fillStyle = 'rgba(255,255,255,.7)'; x.fillRect(0, y0 + 3, w, 2);
        x.strokeStyle = 'rgba(160,156,142,.55)'; x.lineWidth = 1.5; x.strokeRect(14, y0 + 12, 120, 40); x.strokeRect(166, y0 + 12, 120, 40);
      }
      x.fillStyle = 'rgba(150,150,140,.25)'; x.fillRect(0, 0, 3, h); x.fillRect(w - 3, 0, 3, h);
      [46, 146, 253].forEach((cx) => {
        x.fillStyle = '#f7f5ee'; rr(x, cx - 31, 130, 62, 34, 6); x.fill();
        x.fillStyle = '#4c5864'; rr(x, cx - 26, 135, 52, 24, 4); x.fill();
        x.fillStyle = 'rgba(255,255,255,.22)'; x.beginPath(); x.moveTo(cx - 12, 135); x.lineTo(cx + 2, 135); x.lineTo(cx - 10, 159); x.lineTo(cx - 24, 159); x.fill();
      });
      if (P.lamp > 0) {
        const g = x.createRadialGradient(150, 4, 4, 150, 4, 200); g.addColorStop(0, `rgba(255,214,140,${0.55 * P.lamp})`); g.addColorStop(1, 'rgba(255,214,140,0)');
        x.fillStyle = g; x.fillRect(0, 0, w, h);
      }
      const g = x.createLinearGradient(0, h - 26, 0, h); g.addColorStop(0, 'rgba(110,110,104,0)'); g.addColorStop(1, 'rgba(110,110,104,.4)'); x.fillStyle = g; x.fillRect(0, h - 26, w, 26);
    });
    // white side door: two panels, a small window, a lever
    paint(R.door, 170, 390, (x, w, h) => {
      x.fillStyle = '#f0eee7'; x.fillRect(0, 0, w, h);
      x.strokeStyle = 'rgba(150,148,138,.7)'; x.lineWidth = 2.5; x.strokeRect(14, 150, w - 28, 100); x.strokeRect(14, 262, w - 28, 112);
      x.fillStyle = '#3b4550'; x.fillRect(38, 26, 94, 92); x.fillStyle = '#f6f4ee'; x.fillRect(38, 70, 94, 4); x.fillRect(82, 26, 4, 92);
      x.fillStyle = 'rgba(255,255,255,.2)'; x.beginPath(); x.moveTo(46, 30); x.lineTo(72, 30); x.lineTo(50, 114); x.lineTo(42, 114); x.fill();
      x.fillStyle = '#8a9098'; rr(x, 132, 190, 20, 8, 3); x.fill(); x.fillStyle = '#6d747c'; x.fillRect(138, 202, 8, 14);
      x.fillStyle = 'rgba(120,116,104,.22)'; x.fillRect(0, 0, 4, h); x.fillRect(w - 3, 0, 3, h);
      const g = x.createLinearGradient(0, h - 40, 0, h); g.addColorStop(0, 'rgba(110,110,104,0)'); g.addColorStop(1, 'rgba(110,110,104,.4)'); x.fillStyle = g; x.fillRect(0, h - 40, w, 40);
    });
    // the two shop windows: shelves, goods, notices
    const shopWin = (rect, dw, dh, seed, neon) => paint(rect, dw, dh, (x, w, h) => {
      const r = rng(seed);
      const g = x.createLinearGradient(0, 0, 0, h);
      if (lit) { g.addColorStop(0, '#f8d894'); g.addColorStop(1, '#e0a04c'); } else { g.addColorStop(0, '#8ea2b6'); g.addColorStop(0.45, '#4a5967'); g.addColorStop(1, '#27313b'); }
      x.fillStyle = g; x.fillRect(0, 0, w, h);
      const goods = lit ? ['#b4432f', '#8a5a2a', '#506a96', '#4f7a54', '#e8dcc0', '#7a3a2a'] : ['#7e3a34', '#8a7a4c', '#34506e', '#3d5e44', '#9a948a', '#5a3a30'];
      [h * 0.42, h * 0.7, h * 0.96].forEach((sy, si) => {
        for (let px = 6; px < w - 14;) {
          const gw = 12 + r() * 20, gh = 14 + r() * 24;
          x.fillStyle = goods[(r() * goods.length) | 0]; x.fillRect(px, sy - gh, gw, gh); px += gw + 3 + r() * 6;
        }
        x.fillStyle = lit ? '#5a3a1c' : '#161c22'; x.fillRect(0, sy, w, 4);
      });
      for (let i = 0; i < 4; i++) { x.fillStyle = ['#f4efe0', '#f1d98a', '#e9ecee', '#e4a79a'][i]; const px = 14 + i * 28 + r() * 8, py = 10 + r() * 14; x.fillRect(px, py, 20, 26); x.fillStyle = 'rgba(40,40,50,.45)'; for (let l = 0; l < 4; l++) x.fillRect(px + 3, py + 5 + l * 5, 14, 1.5); }
      if (neon) {
        x.fillStyle = '#151a22'; rr(x, w - 96, 12, 84, 38, 5); x.fill();
        letters(x, 'AÇIK', w - 54, 31, 26, lit ? '#ff6a4a' : '#8a4a44', { weight: 800, gap: 0.12, seed: 3 });
        x.strokeStyle = lit ? '#ff8a6a' : '#6a4a48'; x.lineWidth = 2; rr(x, w - 94, 14, 80, 34, 4); x.stroke();
      }
      x.fillStyle = 'rgba(255,255,255,.2)'; x.beginPath(); x.moveTo(w * 0.15, 0); x.lineTo(w * 0.34, 0); x.lineTo(w * 0.14, h); x.lineTo(0, h); x.lineTo(0, h * 0.6); x.fill();
      x.fillStyle = 'rgba(20,24,30,.35)'; x.fillRect(0, 0, w, 5); x.fillRect(0, 0, 4, h); x.fillRect(w - 4, 0, 4, h);
    });
    shopWin(R.winA, 256, 200, 61, false); shopWin(R.winB, 256, 190, 77, true);
    paint(R.shopDoor, 170, 330, (x, w, h) => {
      const g = x.createLinearGradient(0, 0, 0, h);
      if (lit) { g.addColorStop(0, '#f6d890'); g.addColorStop(1, '#e2a24e'); } else { g.addColorStop(0, '#6e8296'); g.addColorStop(0.5, '#3a4753'); g.addColorStop(1, '#222b34'); }
      x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.fillStyle = lit ? 'rgba(120,70,30,.55)' : 'rgba(10,14,20,.5)'; x.fillRect(w * 0.12, h * 0.1, w * 0.76, h * 0.5);
      x.fillStyle = 'rgba(255,255,255,.18)'; x.beginPath(); x.moveTo(w * 0.1, 0); x.lineTo(w * 0.4, 0); x.lineTo(w * 0.12, h); x.lineTo(0, h); x.lineTo(0, h * 0.5); x.fill();
      x.fillStyle = '#e9e6dd'; x.fillRect(0, h - 34, w, 34);
      x.strokeStyle = '#c93f30'; x.lineWidth = 4; x.strokeRect(6, 6, w - 12, h - 12);
      x.fillStyle = '#f2efe6'; x.fillRect(w * 0.15, h * 0.2, 28, 36); x.fillStyle = 'rgba(40,40,50,.5)'; for (let l = 0; l < 5; l++) x.fillRect(w * 0.15 + 4, h * 0.2 + 6 + l * 5, 20, 1.5);
    });
    paint(R.endWin, 150, 104, (x, w, h) => {
      const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#9fb2c4'); g.addColorStop(1, '#4a5a6a'); x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(0, 0, 20, h); x.fillStyle = '#e8e8e2'; x.fillRect(w / 2 - 2, 0, 4, h);
    });
    // a dark-red and black drinks machine with a lit panel
    paint(R.vend, 200, 390, (x, w, h) => {
      x.fillStyle = '#1d1315'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#6a1620'; x.fillRect(8, 8, w - 16, 26);
      x.fillStyle = '#8a2a34'; x.fillRect(8, 8, w - 16, 3);
      const g = x.createLinearGradient(0, 44, 0, 280); g.addColorStop(0, '#fff3cf'); g.addColorStop(1, '#f2cf84'); x.fillStyle = g; x.fillRect(14, 44, 130, 232);
      const r = rng(5), bc = ['#7a1a22', '#2f4a78', '#2f6a44', '#d8d0bc', '#5a3822', '#a8782a'];
      for (let row = 0; row < 4; row++) {
        const sy = 44 + 56 * (row + 1);
        for (let c = 0; c < 5; c++) {
          const bx = 22 + c * 24, bh = 36 + r() * 8;
          x.fillStyle = bc[(r() * bc.length) | 0]; rr(x, bx, sy - bh, 14, bh, 5); x.fill();
          x.fillStyle = '#e8e4d8'; x.fillRect(bx + 4, sy - bh - 6, 6, 8);
        }
        x.fillStyle = '#a07a38'; x.fillRect(14, sy, 130, 3);
      }
      x.fillStyle = 'rgba(255,255,255,.25)'; x.beginPath(); x.moveTo(20, 44); x.lineTo(60, 44); x.lineTo(30, 276); x.lineTo(14, 276); x.lineTo(14, 120); x.fill();
      x.fillStyle = '#2b2023'; x.fillRect(152, 44, 36, 232);
      for (let i = 0; i < 6; i++) { x.fillStyle = '#e8e0cc'; x.fillRect(159, 54 + i * 22, 22, 11); }
      x.fillStyle = '#0c0809'; x.fillRect(166, 196, 6, 40); x.fillStyle = '#d8423a'; x.fillRect(162, 246, 14, 6);
      x.fillStyle = '#0e0a0b'; x.fillRect(14, 296, 130, 72); x.fillStyle = '#9aa0a6'; x.fillRect(14, 296, 130, 4);
      x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(0, 0, 5, h);
    });
    // grey plate: MADENİ YAĞ / SATILIR
    paint(R.plate, 360, 196, (x, w, h) => {
      x.fillStyle = '#5f6670'; x.fillRect(0, 0, w, h);
      const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,.14)'); g.addColorStop(1, 'rgba(0,0,0,.18)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.strokeStyle = '#dfe3e6'; x.lineWidth = 6; x.strokeRect(10, 10, w - 20, h - 20);
      x.fillStyle = '#e0443a'; x.fillRect(34, 96, w - 68, 4);
      const f1 = fit(x, 'MADENİ YAĞ', w - 70, 66, 800);
      letters(x, 'MADENİ YAĞ', w / 2, 66, f1, '#f3f1e8', { weight: 800, seed: 8, shadow: 'rgba(10,14,20,.45)' });
      const f2 = fit(x, 'SATILIR', w - 150, 56, 800);
      letters(x, 'SATILIR', w / 2, 144, f2, '#f3f1e8', { weight: 800, seed: 9, shadow: 'rgba(10,14,20,.45)' });
      streaks(x, w, h, 16, 'rgba(230,236,240,A)', 14, 0.6);
    });
    // SERVİS, blue letters on the white fascia
    paint(R.service, 520, 128, (x, w, h) => {
      const f = fit(x, 'SERVİS', w - 40, 112, 800);
      letters(x, 'SERVİS', w / 2, h * 0.58, f, '#2f6fb2', { weight: 800, seed: 2, gap: 0.09 });
      x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(210,225,240,.22)'; for (let i = 0; i < 22; i++) x.fillRect(Math.random() * 0 + (i * 53) % w, 0, 3, h);
      x.globalCompositeOperation = 'source-over';
    });
    // a pump's dial window and label strip
    paint(R.dial, 170, 170, (x, w, h) => {
      x.fillStyle = '#eceae3'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#d6d3ca'; x.fillRect(0, 0, w, 14);
      x.fillStyle = '#2a2e35'; rr(x, 14, 24, w - 28, 62, 6); x.fill();
      x.fillStyle = '#151a20'; x.fillRect(20, 30, w - 40, 50);
      [0, 1, 2].forEach((i) => { x.fillStyle = '#d9e4c8'; x.fillRect(24 + i * 40, 36, 34, 17); x.fillStyle = '#26301c'; x.fillRect(30 + i * 40, 41, 22, 7); });
      [0, 1].forEach((i) => { x.fillStyle = '#e8e8e0'; x.beginPath(); x.arc(46 + i * 78, 68, 8, 0, TAU); x.fill(); x.strokeStyle = '#1b1f25'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(46 + i * 78, 68); x.lineTo(50 + i * 78, 62); x.stroke(); });
      x.fillStyle = 'rgba(255,255,255,.2)'; x.beginPath(); x.moveTo(22, 26); x.lineTo(58, 26); x.lineTo(30, 84); x.lineTo(22, 84); x.fill();
      x.fillStyle = '#c9c6bb'; rr(x, 14, 104, w - 28, 44, 4); x.fill();
      x.fillStyle = '#f2f0e8'; x.fillRect(20, 110, w - 40, 32);
      x.fillStyle = 'rgba(60,64,72,.55)'; x.fillRect(26, 117, 88, 4); x.fillRect(26, 127, 62, 4); x.fillStyle = '#d8332a'; x.fillRect(122, 117, 20, 14);
      x.fillStyle = 'rgba(120,120,112,.28)'; x.fillRect(0, h - 22, w, 22);
    });
    paint(R.disc, 190, 190, (x, w) => {
      const c = w / 2;
      x.fillStyle = '#f4f4f0'; x.beginPath(); x.arc(c, c, c - 3, 0, TAU); x.fill();
      x.strokeStyle = '#c9cdd2'; x.lineWidth = 9; x.beginPath(); x.arc(c, c, c - 18, 0, TAU); x.stroke();
      x.strokeStyle = '#eef0f1'; x.lineWidth = 4; x.beginPath(); x.arc(c, c, c - 18, 0, TAU); x.stroke();
      x.strokeStyle = '#b6bbc1'; x.lineWidth = 5; x.beginPath(); x.moveTo(c - 44, c - 44); x.lineTo(c + 44, c + 44); x.moveTo(c + 44, c - 44); x.lineTo(c - 44, c + 44); x.stroke();
      x.fillStyle = '#d4d8dc'; x.beginPath(); x.arc(c, c, 11, 0, TAU); x.fill();
    });
    // the Turkish flag: red field, white crescent opening to the fly, the star just outside it
    paint(R.flag, 384, 256, (x, w, h) => {
      x.fillStyle = '#e30a17'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#ffffff'; x.beginPath(); x.arc(0.5 * h, 0.5 * h, 0.25 * h, 0, TAU); x.fill();
      x.fillStyle = '#e30a17'; x.beginPath(); x.arc(0.5625 * h, 0.5 * h, 0.2 * h, 0, TAU); x.fill();
      x.fillStyle = '#ffffff'; x.beginPath();
      const sx = 0.8125 * h, sy = 0.5 * h, ro = 0.125 * h, ri = ro * 0.382;
      for (let i = 0; i < 10; i++) { const a = PI + i * PI / 5, rad = i % 2 ? ri : ro; x[i ? 'lineTo' : 'moveTo'](sx + Math.cos(a) * rad, sy + Math.sin(a) * rad); }
      x.closePath(); x.fill();
    });
  }
  drawAll();
  /* the sign face may not have loaded yet: redraw once it has, into the same rectangles */
  if (typeof document !== 'undefined' && document.fonts && document.fonts.load) {
    document.fonts.load(`800 40px "Bricolage Grotesque"`, 'SERVİS ĞÇ').then((f) => { if (f && f.length && !gone) { drawAll(); tex.needsUpdate = true; } }).catch(() => {});
  }

  /* ---------- sky, fog, trees ---------- */
  scene.add(skyDome(ctx, P));
  const T = new Kit(false, P.ink);
  const trees = [
    [-4.6, -8, 12.5, 11, 0.5], [7.6, -18, 17, 23, -0.4], [17.5, -20, 19, 37, 0.3], [21.5, -25, 21, 41, 0.2],
    [-17, -30, 18, 53, 0.3], [-31, -24, 16, 61, -0.3], [32, -34, 20, 71, 0.2]
  ];
  trees.forEach(([x, z, H, s, lean]) => lacyTree(T, x, z, H, s, P.tree, { lean, depth: low ? 5 : 6, limbs: low ? 6 : 8 }));
  scene.add(T.build(mats));
  scene.add(veil(ctx, { w: 320, h: 70, z: -6, col: P.veil, op: P.veilOp, y0: 18, y1: 50, nx: 0.05, ny: 0.07, speed: 1.1, order: 3 }));
  scene.add(veil(ctx, { w: 360, h: 80, z: -17, col: P.veil, op: P.veilOp + 0.04, y0: 22, y1: 60, nx: 0.04, ny: 0.06, speed: 1.5, order: 3 }));
  scene.add(veil(ctx, { w: 360, h: 80, z: -40, col: P.veil, op: 0.5, y0: 30, y1: 70, nx: 0.03, ny: 0.05, speed: 1.8, order: 3 }));

  /* ---------- the building ---------- */
  const K = new Kit(false, P.ink);
  const X1 = 17.2, glassGlow = lit ? 0.9 : 0;
  // body, roof with its ribbed edge, fascia
  K.box(X1, 4.42, 7.5, [X1 / 2, 2.21, -3.75], { color: C.white, mottle: 0.3, ink: 1 });
  K.box(X1 + 0.5, 0.16, 8.05, [X1 / 2, 4.5, -3.775], { color: C.whiteLo, snow: 1, ink: 0.9 });
  const rib = cylGeo(0.11, 0.11, 7.9, 8);
  for (let i = 0; i < 80; i++) K.add(rib, { p: [0.12 + i * 0.2175, 4.58, -3.65], r: [PI / 2, 0, 0], s: [1, 1, 0.75], color: 0xe9e9e5, snow: 1, ink: 0.42, edge: false, mottle: 0.1 });
  K.add(G.sphere, { p: [X1 / 2, 4.72, -4.4], s: [8.2, 0.22, 3.0], color: 0xffffff, snow: 1, ink: 0, edge: false, mottle: 0 });
  skin(K, 0, X1, 3.23, 4.42, 0, 0.05, R.fascia);
  K.box(X1 + 0.2, 0.07, 0.13, [X1 / 2, 3.2, 0.06], { color: C.trim, ink: 0.6, snow: 1 });
  skin(K, -0.05, 0, 0, 4.42, -7.5, 0, R.end); skin(K, X1, X1 + 0.05, 0, 4.42, -7.5, 0, R.end);
  K.box(0.07, 0.34, 7.5, [-0.035, 0.17, -3.75], { color: C.concrete, ink: 0.6, snow: 1 });
  K.box(0.07, 0.34, 7.5, [X1 + 0.035, 0.17, -3.75], { color: C.concrete, ink: 0.6, snow: 1 });
  K.cyl(0.045, 0.045, 4.0, [X1 - 0.12, 2.4, 0.16], { color: C.white, ink: 0.5 }, 7);
  K.cyl(0.045, 0.045, 3.0, [-0.1, 2.5, -0.25], { color: 0xaeb4ba, ink: 0.4 }, 6);
  // service: SERVİS above the garage, a lamp on the fascia
  flat(K, R.service, [11.2, 3.84, 0.062], [3.0, 0.74], { color: C.white });
  K.box(0.24, 0.17, 0.2, [7.35, 3.92, 0.12], { color: C.dark, ink: 0.7, snow: 1 });
  K.sphere(0.065, [7.35, 3.88, 0.24], { color: 0xfff0c0, glow: 1, flick: 0.5, ink: 0.3, edge: false });
  // left shop: pale-blue sign band with the red disc, navy shelf, brick, two windows, the glazed door
  skin(K, 0.05, 6.2, 0, 2.2, 0, 0.09, R.brick, { ink: 0.45, edge: 38 });
  K.box(6.15, 0.33, 0.2, [3.125, 2.375, 0.1], { color: C.navy, ink: 0.7, snow: 1 });
  K.box(4.1, 0.65, 0.22, [2.25, 2.875, 0.19], { color: C.skyBand, ink: 0.85, snow: 1, glow: 0.85 });
  K.cyl(0.26, 0.26, 0.05, [0.8, 2.88, 0.33], { color: C.disc, ink: 0.6, glow: 0.8, r: [PI / 2, 0, 0] }, 18);
  [[0.54, 2.1, R.winA], [4.3, 5.8, R.winB]].forEach(([x0, x1, rect]) => {
    const y0 = 0.9, y1 = 2.08, cx = (x0 + x1) / 2;
    flat(K, rect, [cx, (y0 + y1) / 2, 0.1], [x1 - x0, y1 - y0], { glow: glassGlow * 0.8 });
    frame(K, x0, x1, y0, y1, 0.07, 0.09, 0.16, C.trim);
    K.box(0.05, y1 - y0, 0.14, [x0 + (x1 - x0) * 0.4, (y0 + y1) / 2, 0.1], { color: C.trim, ink: 0.5 });
    K.box(x1 - x0 + 0.34, 0.07, 0.3, [cx, y0 - 0.1, 0.17], { color: C.trim, ink: 0.7, snow: 1 });
  });
  flat(K, R.shopDoor, [3.215, 1.14, 0.1], [0.99, 2.0], { glow: glassGlow * 0.8 });
  frame(K, 2.72, 3.71, 0.14, 2.14, 0.1, 0.09, 0.16, C.trim);
  K.box(0.04, 0.5, 0.06, [3.58, 1.1, 0.2], { color: C.steel, ink: 0.5 });
  K.box(1.5, 0.13, 0.5, [3.215, 0.065, 0.3], { color: C.island, ink: 0.7, snow: 1 });
  // the Turkish flag on a short staff over the door
  K.limb([2.9, 2.42, 0.3], [3.28, 3.52, 1.05], 0.02, 0.016, { color: 0x3a3e45, ink: 0.35, edge: false }, 5);
  K.sphere(0.035, [3.29, 3.55, 1.06], { color: 0xd9b45a, ink: 0.3, edge: false });
  K.add(new THREE.PlaneGeometry(1, 1, 10, 4), {
    p: [3.76, 3.18, 0.98], s: [0.95, 0.63, 1], tex: R.flag, ink: 0, edge: false, mottle: 0,
    anim: { k: 1, amp: 0.09, phase: 0.7, axis: 'x' }
  });
  // middle: weathered blue wall, drinks machine, white side door and its plate
  skin(K, 4.3, 9.55, 0, 3.23, 0, 0.05, R.blue, { rust: 0.22, ink: 0.4, edge: false });
  K.box(1.0, 1.95, 0.72, [6.75, 1.0, 0.42], { color: C.machine, ink: 0.9, snow: 1 });
  flat(K, R.vend, [6.75, 1.0, 0.795], [0.92, 1.84], { glow: 0.5 });
  frame(K, 8.4, 9.3, 0.08, 2.1, 0.09, 0.085, 0.15, C.trim);
  K.box(0.9, 2.02, 0.08, [8.85, 1.09, 0.09], { color: C.white, ink: 0.5 });
  flat(K, R.door, [8.85, 1.09, 0.148], [0.88, 2.0]);
  K.box(1.2, 0.08, 0.42, [8.85, 0.04, 0.26], { color: C.island, ink: 0.7, snow: 1 });
  K.box(1.2, 0.65, 0.05, [8.9, 2.575, 0.075], { color: C.plate, ink: 0.8, snow: 1 });
  flat(K, R.plate, [8.9, 2.575, 0.112], [1.16, 0.63]);
  // garage door, its frame, the lamp above it
  frame(K, 9.6, 12.6, 0, 3.1, 0.12, 0.09, 0.16, C.trim, { snow: 1 });
  K.box(3.0, 3.1, 0.07, [11.1, 1.55, 0.075], { color: C.garage, ink: 0.6 });
  flat(K, R.garage, [11.1, 1.55, 0.14], [2.96, 3.06], { glow: 0 });
  K.box(3.5, 0.05, 0.5, [11.1, 0.025, 0.3], { color: C.island, ink: 0.4, snow: 1 });
  K.add(G.sphere, { p: [11.4, 0.1, 0.62], s: [1.7, 0.2, 0.65], color: 0xffffff, snow: 1, ink: 0, edge: false, mottle: 0 });
  K.limb([11.1, 3.5, 0.12], [11.1, 3.52, 0.64], 0.02, 0.02, { color: C.dark, ink: 0.4, edge: false }, 5);
  K.cyl(0.26, 0.07, 0.2, [11.1, 3.5, 0.68], { color: 0x3b4048, ink: 0.7, snow: 1 }, 12);
  K.sphere(0.085, [11.1, 3.36, 0.68], { color: 0xfff2c8, glow: 1, flick: 0.7, ink: 0.3, edge: false });
  // right: blue panel with the round sign, white corrugated below
  skin(K, 12.85, X1, 0.82, 3.25, 0, 0.05, R.blueR, { rust: 0.18, ink: 0.4, edge: false });
  skin(K, 12.6, X1, 0, 0.84, 0, 0.05, R.whiteLo, { ink: 0.3 });
  K.cyl(0.56, 0.56, 0.14, [14.35, 2.45, 0.12], { color: 0xf2f2ee, ink: 0.8, glow: 0.6, r: [PI / 2, 0, 0] }, 24);
  flat(K, R.disc, [14.35, 2.45, 0.205], [1.12, 1.12], { glow: 0.6, geo: new THREE.CircleGeometry(0.5, 32) });
  // left end: a window, the meter and its conduit
  K.add(G.plane, { p: [-0.072, 2.2, -3.2], s: [1.0, 0.7, 1], r: [0, -PI / 2, 0], tex: R.endWin, ink: 0, edge: false, mottle: 0 });
  frame(K, -0.5, 0.5, 1.85, 2.55, 0.06, 0, 0.12, C.trim, { snow: 0.6 });
  K.box(0.16, 0.42, 0.3, [-0.08, 1.45, -0.55], { color: 0xaeb4ba, ink: 0.6, snow: 1 });
  // pallets against the corner
  K.box(0.85, 1.05, 0.7, [-0.95, 0.53, 0.5], { color: C.wood, ink: 0.7, snow: 1, boards: 1, mottle: 0.8 });
  K.box(0.8, 0.12, 0.66, [-0.9, 1.11, 0.5], { color: 0x7a6450, ink: 0.5, snow: 1 });
  // roof: the antenna mast with its crossbars, guy wires, the service wire out to a pole
  const mast = { color: 0x9aa1a9, ink: 0.35, edge: false };
  K.box(0.3, 0.07, 0.3, [0.45, 4.66, -0.6], { color: C.dark, ink: 0.5 });
  K.limb([0.45, 4.7, -0.6], [0.45, 6.95, -0.6], 0.03, 0.022, mast, 5);
  [[6.5, 1.8, [0.7, 0.62, 0.55, 0.5, 0.44]], [6.05, 1.2, [0.5, 0.44, 0.38]]].forEach(([by, len, hs]) => {
    K.limb([0.45 - len / 2, by, -0.6], [0.45 + len / 2, by, -0.6], 0.018, 0.018, mast, 4);
    hs.forEach((h, i) => { const ex = 0.45 - len / 2 + 0.12 + i * (len - 0.24) / (hs.length - 1); K.limb([ex, by - h / 2, -0.6], [ex, by + h / 2, -0.6], 0.011, 0.011, mast, 3); });
  });
  K.line([0.45, 6.9, -0.6], [-0.2, 4.62, 0.1], 0x555b63); K.line([0.45, 6.9, -0.6], [1.3, 4.62, 0.1], 0x555b63); K.line([0.45, 6.9, -0.6], [0.45, 4.62, 0.3], 0x555b63);
  K.box(0.05, 0.05, 0.3, [-0.02, 4.15, -0.2], { color: C.dark, ink: 0.4, edge: false });
  wire(K, [-0.02, 4.15, -0.2], [-25.5, 7.3, 2.4], 1.7, 0x2a2f3a, 0.3, 0.03);
  wire(K, [-0.02, 4.1, -0.15], [-25.5, 7.0, 2.4], 1.5, 0x2a2f3a, 1.1, 0.03);
  K.limb([-25.5, 0, 2.4], [-25.5, 8.2, 2.4], 0.14, 0.1, { color: 0x5e4e42, ink: 0.3, edge: false }, 6);
  K.box(2.2, 0.11, 0.11, [-25.5, 7.55, 2.4], { color: 0x5e4e42, ink: 0.3, edge: false });
  K.box(1.2, 0.09, 0.09, [-25.5, 6.95, 2.4], { color: 0x5e4e42, ink: 0.3, edge: false });
  K.line([-25.5, 8.2, 2.4], [-25.5, 8.6, 2.4], 0x3a3a3e);

  /* ---------- the forecourt: island, canopy post, two pumps with hoses, bollards ---------- */
  const IZ = 6.0;
  K.box(7.8, 0.2, 1.4, [2.65, 0.1, IZ], { color: C.island, ink: 0.85, mottle: 0.7 });
  K.box(0.36, 0.05, 0.36, [2.65, 0.225, IZ], { color: C.steel, ink: 0.5 });
  K.cyl(0.055, 0.05, 3.5, [2.65, 1.98, IZ], { color: C.white, ink: 0.7 }, 10);
  K.cyl(0.085, 0.07, 0.1, [2.65, 3.78, IZ], { color: C.white, ink: 0.6, snow: 1 }, 10);
  K.cyl(0.24, 0.07, 0.17, [2.65, 3.9, IZ], { color: 0x3b4048, ink: 0.7, snow: 1 }, 12);
  K.sphere(0.075, [2.65, 3.77, IZ], { color: 0xfff0c0, glow: 1, flick: 0.4, ink: 0.3, edge: false });
  [0.84, 4.45].forEach((px, pi) => {
    K.box(0.9, 0.1, 0.66, [px, 0.25, IZ], { color: 0x3a3d44, ink: 0.7 });
    K.box(0.78, 0.72, 0.56, [px, 0.66, IZ], { color: C.pumpRed, color2: tint(C.pumpRed, 1.12), ink: 0.9, mottle: 0.5, rust: 0.12 });
    K.box(0.82, 0.78, 0.58, [px, 1.41, IZ], { color: C.pumpWhite, ink: 0.9 });
    flat(K, R.dial, [px, 1.41, IZ + 0.303], [0.74, 0.7]);
    K.box(0.9, 0.1, 0.64, [px, 1.85, IZ], { color: C.pumpWhite, ink: 0.8, snow: 1 });
    K.add(G.sphere, { p: [px, 1.93, IZ], s: [0.44, 0.075, 0.31], color: 0xffffff, snow: 1, ink: 0, edge: false, mottle: 0 });
    K.add(G.sphere, { p: [px - 0.3, 0.55, IZ + 0.27], s: [0.16, 0.26, 0.05], color: 0xf1d6d6, ink: 0, edge: false, mottle: 0.2 });
    [-1, 1].forEach((s) => {
      K.box(0.08, 0.26, 0.12, [px + s * 0.45, 1.22, IZ + 0.02], { color: C.dark, ink: 0.6 });
      K.box(0.07, 0.22, 0.09, [px + s * 0.53, 1.18, IZ + 0.02], { color: 0x25272c, ink: 0.6, edge: false });
      K.limb([px + s * 0.53, 1.08, IZ + 0.02], [px + s * 0.49, 0.9, IZ + 0.02], 0.014, 0.012, { color: 0x30343a, ink: 0.4, edge: false }, 4);
      const rel = [[0.53, 1.3, 0], [0.6, 1.05, 0.02], [0.8, 0.7, 0.07], [1.02, 0.46, 0.1], [1.07, 0.31, 0.1], [0.86, 0.25, 0.05], [0.6, 0.3, -0.01], [0.4, 0.46, -0.04]];
      const curve = new THREE.CatmullRomCurve3(rel.map((p) => new THREE.Vector3(px + s * p[0], p[1], IZ + 0.02 + p[2])));
      K.add(new THREE.TubeGeometry(curve, 28, 0.024, 5, false), { color: C.rubber, ink: 0.4, edge: false, mottle: 0.1 });
    });
  });
  K.cyl(0.035, 0.035, 0.45, [5.4, 0.43, IZ + 0.15], { color: C.steel, ink: 0.5 }, 6);
  K.limb([5.4, 0.62, IZ + 0.15], [5.62, 0.62, IZ + 0.15], 0.03, 0.03, { color: C.steel, ink: 0.4, edge: false }, 5);
  [[-0.85, 6.55], [6.2, 6.45]].forEach(([bx, bz], i) => {
    K.cyl(0.115, 0.115, 0.05, [bx, 0.085, bz], { color: C.dark, ink: 0.5 }, 8);
    K.cyl(0.075, 0.075, 1.15, [bx, 0.66, bz], { color: C.pumpRed, color2: tint(C.pumpRed, 1.12), ink: 0.9, snow: 1, mottle: 0.5 }, 10);
    K.add(G.sphere, { p: [bx, 1.25, bz], s: [0.095, 0.055, 0.095], color: 0xffffff, snow: 1, ink: 0, edge: false, mottle: 0 });
    K.add(G.sphere, { p: [bx - 0.045, 0.5 + i * 0.1, bz + 0.03], s: [0.05, 0.3, 0.05], color: 0xf1d6d6, ink: 0, edge: false, mottle: 0.2 });
  });

  /* ---------- the apron, tracks, drifts, weeds ---------- */
  K.box(27, 0.07, 11.4, [9, 0.035, 5.7], { color: C.concrete, ink: 0.55, mottle: 0.8 });
  K.box(7.9, 0.012, 0.05, [2.65, 0.205, IZ - 0.62], { color: 0x9d978a, ink: 0, edge: false });
  const Gk = new Kit(false, P.ink);
  Gk.box(600, 0.6, 600, [0, -0.3, 0], { color: P.ground, snow: 1, ink: 0, edge: false, mottle: 0.12 });
  const patch = (x, y, z, rx, ry, rz) => Gk.add(G.sphere, { p: [x, y, z], s: [rx, ry, rz], r: [0, ran() * PI, 0], color: 0xffffff, snow: 1, ink: 0, edge: false, mottle: 0 });
  for (let i = 0; i < 30; i++) patch(-3 + ran() * 24, 0.07, 0.7 + ran() * 9.8, 0.6 + ran() * 2.2, 0.035, 0.45 + ran() * 1.3);
  for (let i = 0; i < 6; i++) patch(-0.8 + ran() * 7, 0.2, IZ - 0.5 + ran(), 0.3 + ran() * 0.6, 0.03, 0.25 + ran() * 0.2);
  [[2.5, 0.55, 3.2], [8, 0.5, 2.6], [14, 0.5, 3.4], [1, 0.4, 2], [-1.4, 0.6, 1.6]].forEach(([x, z, rx]) => patch(x, 0.07, z, rx, 0.07, 0.38));
  for (let i = 0; i < 40; i++) {
    const x = -34 + ran() * 78, z = 11.8 + ran() * 33, big = ran() < 0.3;
    Gk.add(G.sphere, { p: [x, -0.02, z], s: [big ? 6 + ran() * 5 : 2.5 + ran() * 4, 0.14 + ran() * 0.22, big ? 2.6 + ran() * 2.4 : 1.6 + ran() * 2.4], r: [0, ran() * 0.3 - 0.15, 0], color: 0xfdfeff, snow: 1, ink: 0, edge: false, mottle: 0.1 });
  }
  for (let i = 0; i < 12; i++) Gk.add(G.sphere, { p: [-34 + ran() * 24, -0.02, -4 + ran() * 14], s: [2 + ran() * 4, 0.16 + ran() * 0.22, 1.4 + ran() * 2.2], color: 0xfdfeff, snow: 1, ink: 0, edge: false, mottle: 0.1 });
  const trackCol = lit && P.lamp > 0.9 ? 0xa8b4d0 : 0xc3cddc;
  const track = (p0, p1, p2, side) => {
    let prev = null;
    for (let i = 0; i <= 26; i++) {
      const t = i / 26, u = 1 - t;
      const pt = [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0] + side * 0.75, u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]];
      if (prev) {
        const dx = pt[0] - prev[0], dz = pt[1] - prev[1], len = Math.hypot(dx, dz);
        Gk.box(len + 0.06, 0.02, 0.15, [(pt[0] + prev[0]) / 2, 0.03, (pt[1] + prev[1]) / 2], { r: [0, -Math.atan2(dz, dx), 0], color: trackCol, ink: 0, edge: false, mottle: 0.2 });
      }
      prev = pt;
    }
  };
  [-1, 1].forEach((s) => {
    track([30, 46], [22, 24], [11, 10.5], s); track([-22, 40], [-6, 22], [3, 11.5], s * 0.9);
  });
  const weed = low ? 14 : 30, wc = P.lamp > 0.9 ? 0x4a4a62 : 0x7e6c50;
  for (let i = 0; i < weed; i++) {
    const x = -28 + ran() * 56, z = 12 + ran() * 30, n = 6 + ((ran() * 4) | 0);
    for (let k = 0; k < n; k++) { const a = ran() * TAU, h = 0.25 + ran() * 0.35; Gk.line([x, 0, z], [x + Math.cos(a) * 0.22, h, z + Math.sin(a) * 0.15], wc); }
  }
  for (let i = 0; i < 4; i++) { const x = 6 + i * 3.5 + ran() * 2; for (let k = 0; k < 6; k++) { const a = ran() * TAU, h = 0.25 + ran() * 0.3; Gk.line([x, 0.06, 0.5], [x + Math.cos(a) * 0.2, h, 0.5 + Math.sin(a) * 0.12], wc); } }
  for (let i = 0; i < 44; i++) Gk.box(0.07 + ran() * 0.05, 0.012, 0.05, [-30 + ran() * 60, 0.012, 13 + ran() * 32], { r: [0, ran() * PI, 0], color: wc, ink: 0, edge: false, mottle: 0 });
  shrub(K, -2.7, 1.5, 1.45, 0x7d6e5e, 77);
  K.add(G.sphere, { p: [-2.7, 0.04, 1.5], s: [0.9, 0.12, 0.7], color: 0xffffff, snow: 1, ink: 0, edge: false, mottle: 0 });
  scene.add(K.build(mats)); scene.add(Gk.build(mats));

  /* ---------- low blown snow, light, falling snow ---------- */
  scene.add(veil(ctx, { w: 320, h: 2.6, z: 3.2, col: 0xffffff, op: P.lamp > 0.9 ? 0.16 : 0.34, y0: 0.2, y1: 2.5, nx: 0.14, ny: 0.9, speed: 2.4, order: 6 }));
  scene.add(veil(ctx, { w: 320, h: 2.2, z: 24, col: 0xffffff, op: P.lamp > 0.9 ? 0.12 : 0.26, y0: 0.1, y1: 2.2, nx: 0.11, ny: 0.8, speed: 2.9, order: 6 }));
  const lights = [
    [11.1, 3.3, 0.9, 1], [2.65, 3.7, IZ, 0.8], [3.4, 1.5, 1.5, 0.9], [6.8, 1.2, 1.2, 0.5]
  ];
  let lightMat = null;
  if (P.lamp > 0) {
    const a = P.lamp, warm = [1, 0.74, 0.34], pale = [0.95, 0.85, 0.62], red = [0.9, 0.42, 0.28];
    const lm = lightMesh(ctx, [
      { c: [11.1, 0.09, 3.6], w: 11, h: 7.5, ground: true, rgb: warm, a: 0.58 * a }, { c: [11.1, 3.3, 0.9], w: 2.6, h: 2.6, rgb: warm, a: 0.55 * a },
      { c: [3.2, 0.09, 3.3], w: 10, h: 5.4, ground: true, rgb: warm, a: 0.46 * a }, { c: [2.65, 0.1, IZ + 0.4], w: 7.5, h: 6.4, ground: true, rgb: pale, a: 0.34 * a },
      { c: [2.65, 3.78, IZ + 0.3], w: 2.2, h: 2.2, rgb: pale, a: 0.55 * a }, { c: [6.8, 0.09, 1.7], w: 3.2, h: 2.8, ground: true, rgb: red, a: 0.3 * a },
      { c: [7.35, 3.9, 0.3], w: 1.4, h: 1.4, rgb: pale, a: 0.4 * a }, { c: [2.25, 2.88, 0.4], w: 6.4, h: 2.4, rgb: [0.55, 0.75, 1], a: 0.2 * a }
    ]);
    lightMat = lm.material; scene.add(lm);
  }
  scene.add(snowfall(ctx, P, low ? 1300 : 3200, [PIV[0], 0, PIV[2] + 12], [90, 20, 62], lights));

  /* ---------- framing: a level camera, the forecourt shifted into the free part of the frame ---------- */
  const D = 46;
  function resize(aspect) {
    const tall = aspect < 1.2, band = aspect >= 2.4;
    // wide: the home masthead copy runs to about half the width, so the building keeps to x 0.53-0.96
    const W = tall ? 17.5 : band ? Math.max(36, aspect * 10.5) : 38;
    const sx = tall ? 0.21 : band ? 0.575 : 0.6, sy = tall ? 0.7 : band ? 0.66 : 0.7;
    camera.aspect = aspect;
    camera.fov = 2 * Math.atan((W / aspect / 2) / D) * 180 / PI;
    camera.position.set(PIV[0] + 4, 5.8, PIV[2] + D);
    camera.lookAt(PIV[0], PIV[1], PIV[2]);
    const Wp = 1000, Hp = 1000 / aspect;
    camera.setViewOffset(Wp, Hp, (0.5 - sx) * Wp, (0.5 - sy) * Hp, Wp, Hp);
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  }
  function update(dt, t) {
    if (P.glow > 0) mats.fill.uniforms.uFlick.value = 0.93 + 0.05 * Math.sin(t * 9.3) + 0.03 * Math.sin(t * 23.1) - (Math.sin(t * 0.9) > 0.985 ? 0.35 : 0);
    if (lightMat) lightMat.uniforms.uK.value = 0.96 + 0.04 * Math.sin(t * 1.7);
  }
  return {
    scene, camera, resize, update, pivot: PIV,
    dispose() { gone = true; tex.dispose(); scene.traverse((o) => { if (o.isMesh || o.isPoints) { o.geometry.dispose(); } }); }
  };
}

register('station', { look: 'ink', default: 'day', variants: STATION, make: station, clear: (P) => P.clear, grade: (P) => P.grade });
