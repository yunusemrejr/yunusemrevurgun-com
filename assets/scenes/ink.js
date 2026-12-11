/* Ink scenes for this site: the shared engine (Kit, Atlas, sky, post pass, build) and the lookout family.
   Loaded by scenes.js through a dynamic import, only when a scene is mounted. The study and bosphorus families live in
   families/ and register themselves into FAMILIES from this module's export block.

   The look: flat colour in two or three bands, inverted-hull outlines of uneven weight plus thin crease lines, line boil
   re-seeded four times a second, fills slightly off-register, paper grain, all finished by one post pass.

   Adding a family:
     1. A palette table:  const NAME = { variantA: {...}, variantB: {...} };
     2. A builder:        function name(ctx) -> { scene, camera, resize(aspect), update(dt, t), dispose() }
          ctx = { P: the variant's palette, low: bool, look: shared line/ink uniforms, variant }
          Build static geometry into Kit instances (kit.box, kit.cyl, kit.add, kit.line ...), call kit.build(mats) and
          add the groups to the scene. Animated parts live in their own Kit so the whole group can move; small motions
          inside a Kit use the per-piece `anim` option. Draw signs and window art into an Atlas.
          resize(aspect) sets camera fov/position (keep the horizontal field fixed per orientation so a poster and the
          live canvas match); update() moves things and writes uniforms.
     3. Register it:      FAMILIES.name = { look: 'ink', default: 'a', variants: NAME, make: name,
                            clear: (P) => hex, grade: (P) => {post-pass numbers} }
          A module in families/ calls register(name, def) instead and is listed in MODULES in scenes.js.
     4. Add the name to INK in scenes.js and run dev/scenes/posters.cjs.
   Everything is drawn at load; nothing is downloaded. Draw calls stay at about twenty: static pieces are merged (Kit),
   repeats are baked into the merged buffers. Colours are written in sRGB and kept in sRGB all the way (no tone mapping),
   so the render target is 8 bit and a hex value is what you see. */
import * as THREE from './three.module.min.js';

const TAU = Math.PI * 2;

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rgb = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
const v3 = (h) => new THREE.Vector3(...rgb(h));
const css = (h) => '#' + h.toString(16).padStart(6, '0');
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

/* ---------- GLSL shared by every material ---------- */
const GLSL = /* glsl */`
float h11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
float vn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1., 0., 0.)), f.x), mix(h31(i + vec3(0., 1., 0.)), h31(i + vec3(1., 1., 0.)), f.x), f.y),
             mix(mix(h31(i + vec3(0., 0., 1.)), h31(i + vec3(1., 0., 1.)), f.x), mix(h31(i + vec3(0., 1., 1.)), h31(i + vec3(1., 1., 1.)), f.x), f.y), f.z); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < OCT; i++) { s += a * vn(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
// a = (kind, amplitude, phase, weight). kind 1 flutters (a pennant), kind 2 sways (a standing figure).
vec3 animate(vec3 p, vec4 a, float t){
  if (a.x > .5 && a.x < 1.5) { p.z += sin(a.w * 5. - t * 4.2 + a.z) * a.y * a.w; p.y += sin(a.w * 3. - t * 3. + a.z) * a.y * .25 * a.w; }
  else if (a.x > 1.5 && a.x < 2.5) { p.x += sin(t * .8 + a.z) * a.y * a.w; p.z += cos(t * .6 + a.z) * a.y * .5 * a.w; }
  return p;
}
`;

/* ---------- the shared uniforms: one set, every material points at the same objects ---------- */
function makeLook(film, low, P) {
  return {
    uTime: { value: 0 }, uPx: { value: 0.001 }, uInkPx: { value: 2.4 }, uSeed: { value: 0 },
    uBoil: { value: film || low ? 0 : 1.7 }, uReg: { value: film ? 0 : low ? 0.004 : 0.007 },
    uInkCol: { value: v3(P.ink ?? 0x14161c) },
    uFog: { value: v3(P.fog) }, uFogNear: { value: P.fogNear }, uFogFar: { value: P.fogFar }
  };
}

/* ---------- materials ---------- */
function fillMaterial(look, P, atlasTex, low, skyChunk) {
  const U = {
    ...look,
    uAtlas: { value: atlasTex },
    uLight: { value: v3(P.light) }, uShade: { value: v3(P.shade) }, uLightDir: { value: new THREE.Vector3(...P.lightDir).normalize() },
    uBands: { value: P.bands ?? 1 }, uSnow: { value: P.snow ?? 0 }, uSnowCol: { value: v3(P.snowCol ?? 0xffffff) },
    uRustCol: { value: v3(P.rust ?? 0x9a4a28) }, uGlowK: { value: P.glow ?? 0 }, uFlick: { value: 1 },
    uTimeFill: look.uTime
  };
  if (skyChunk) Object.assign(U, skyChunk.uniforms);
  return new THREE.ShaderMaterial({
    uniforms: U, defines: skyChunk ? { OCT: 2, WET: 1 } : { OCT: 3 },
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
    vertexShader: /* glsl */`
      uniform float uTime, uReg;
      attribute vec3 aCol; attribute vec2 aInk; attribute vec4 aMat, aMat2, aAnim;
      varying vec3 vW, vN, vCol; varying vec4 vMat, vMat2; varying vec2 vUv;
      ${GLSL}
      void main(){
        vec3 p = animate(position, aAnim, uTime);
        vec4 wp = modelMatrix * vec4(p, 1.);
        vW = wp.xyz; vN = normalize(mat3(modelMatrix) * normal);
        vCol = aCol; vMat = aMat; vMat2 = aMat2; vUv = uv;
        vec4 cp = projectionMatrix * viewMatrix * wp;
        cp.xy += (vec2(h11(aInk.y), h11(aInk.y + 3.7)) - .5) * uReg * cp.w;
        gl_Position = cp;
      }`,
    fragmentShader: /* glsl */`
      uniform float uBands, uSnow, uGlowK, uFlick, uFogNear, uFogFar, uTime;
      uniform vec3 uLight, uShade, uLightDir, uSnowCol, uRustCol, uFog;
      uniform sampler2D uAtlas;
      varying vec3 vW, vN, vCol; varying vec4 vMat, vMat2; varying vec2 vUv;
      ${GLSL}
      ${skyChunk ? skyChunk.glsl : ''}
      void main(){
        vec3 N = normalize(vN);
        vec3 V = normalize(cameraPosition - vW);
        float nd = dot(N, uLightDir);
        float k = uBands > .5 ? mix(mix(.3, .66, smoothstep(-.3, -.22, nd)), 1., smoothstep(.2, .26, nd)) : smoothstep(-.55, .8, nd);
        vec3 base = vCol;
        float m = vn3(vW * .45) * .6 + vn3(vW * 1.9) * .4;
        base *= 1. + (m - .5) * .4 * vMat.y;
        float st = vn(vec2((vW.x + vW.z) * 2.3, vW.y * .17 + 3.));
        float drip = smoothstep(.5, .66, st) * smoothstep(.3, .75, vn(vec2((vW.x + vW.z) * 6.5, vW.y * .8)));
        base = mix(base, uRustCol * (.7 + .5 * vn3(vW * 3.)), drip * vMat.x);
        vec4 at = texture2D(uAtlas, vUv);
        base = mix(base, at.rgb, at.a * vMat.w);
        float bd = vMat2.x;
        float bl = fract(vW.y * 2.7);
        base *= 1. - bd * (.05 + .18 * smoothstep(.0, .09, .09 - bl) + .08 * bl);
        vec3 col = base * mix(uShade, uLight, k);
        float sn = smoothstep(.6, .76, N.y + (vn3(vW * 1.3) - .5) * .22) * vMat2.y * uSnow;
        col = mix(col, uSnowCol * mix(uShade, uLight, max(k, .45)), sn);
        #ifdef WET
        if (vMat2.w > .5) {
          vec3 r = reflect(-V, vec3(0., 1., 0.));
          float fr = pow(1. - clamp(V.y, 0., 1.), 2.) * .85 + .1;
          float sl = smoothstep(.5, .68, vn(vW.xz * vec2(.4, .09) + 1.7) + .15 * vn(vW.xz * 2.));
          col = mix(col, skyColor(r) * .9, fr * (1. - sl * .8));
          col = mix(col, uSnowCol * mix(uShade, uLight, .5), sl * .5);
        }
        #endif
        float g = vMat.z * uGlowK * mix(1., uFlick, vMat2.z);
        col = mix(col, base * 1.35 + .05, clamp(g, 0., 1.));
        float f = smoothstep(uFogNear, uFogFar, length(cameraPosition - vW));
        col = mix(col, uFog, f);
        col += (h21(gl_FragCoord.xy) - .5) * .012;
        gl_FragColor = vec4(col, 1.);
      }`
  });
}

function hullMaterial(look) {
  return new THREE.ShaderMaterial({
    uniforms: { ...look }, side: THREE.BackSide, defines: { OCT: 2 },
    vertexShader: /* glsl */`
      uniform float uTime, uPx, uInkPx, uSeed, uBoil;
      attribute vec3 aSmooth; attribute vec2 aInk; attribute vec4 aAnim;
      ${GLSL}
      void main(){
        vec3 p = animate(position, aAnim, uTime);
        vec4 wp = modelMatrix * vec4(p, 1.);
        float depth = -(viewMatrix * wp).z;
        float far = smoothstep(25., 150., depth);
        float px = uInkPx * aInk.x * mix(1., .45, far) * (.7 + .6 * vn3(wp.xyz * .6));
        vec3 n = normalize(mat3(modelMatrix) * aSmooth);
        vec3 j = (vec3(h31(wp.xyz * 3.1 + uSeed), h31(wp.zxy * 2.7 + uSeed + 9.), h31(wp.yzx * 3.9 + uSeed + 17.)) - .5) * uBoil * uPx * depth;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp.xyz + n * px * uPx * depth + j, 1.);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uInkCol, uFog; uniform float uFogNear, uFogFar;
      void main(){ gl_FragColor = vec4(uInkCol, 1.); }`
  });
}

function lineMaterial(look) {
  return new THREE.ShaderMaterial({
    uniforms: { ...look }, defines: { OCT: 2 },
    vertexShader: /* glsl */`
      uniform float uTime, uPx, uSeed, uBoil; uniform vec3 uFog; uniform float uFogNear, uFogFar;
      attribute vec3 aCol; attribute float aOff; attribute vec4 aAnim;
      varying vec3 vCol;
      ${GLSL}
      void main(){
        vec3 p = animate(position, aAnim, uTime);
        vec4 wp = modelMatrix * vec4(p, 1.);
        float depth = -(viewMatrix * wp).z;
        vec3 j = (vec3(h31(wp.xyz * 3.1 + uSeed), h31(wp.zxy * 2.7 + uSeed + 9.), h31(wp.yzx * 3.9 + uSeed + 17.)) - .5) * uBoil * uPx * depth;
        vec4 cp = projectionMatrix * viewMatrix * vec4(wp.xyz + j, 1.);
        cp.xy += aOff * vec2(.0009, .0006) * cp.w;
        cp.z -= .00035 * cp.w;
        float f = smoothstep(uFogNear, uFogFar, depth);
        vCol = mix(aCol, uFog, f * .75);
        gl_Position = cp;
      }`,
    fragmentShader: `varying vec3 vCol; void main(){ gl_FragColor = vec4(vCol, 1.); }`
  });
}

/* ---------- Kit: merges pieces into one buffer (fill + hull + crease lines) ---------- */
const UNIT = new WeakMap();
function prep(geo) {
  let r = UNIT.get(geo);
  if (r) return r;
  const pos = geo.attributes.position.array, nrm = geo.attributes.normal.array, n = pos.length / 3;
  const idx = geo.index ? geo.index.array : Uint32Array.from({ length: n }, (_, i) => i);
  const key = (i) => Math.round(pos[i * 3] * 1e4) + '_' + Math.round(pos[i * 3 + 1] * 1e4) + '_' + Math.round(pos[i * 3 + 2] * 1e4);
  const acc = new Map();
  for (let i = 0; i < n; i++) {
    const k = key(i), a = acc.get(k) || acc.set(k, [0, 0, 0]).get(k);
    a[0] += nrm[i * 3]; a[1] += nrm[i * 3 + 1]; a[2] += nrm[i * 3 + 2];
  }
  const sm = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = acc.get(key(i)), l = Math.hypot(a[0], a[1], a[2]) || 1;
    sm[i * 3] = a[0] / l; sm[i * 3 + 1] = a[1] / l; sm[i * 3 + 2] = a[2] / l;
  }
  geo.computeBoundingBox();
  r = { pos, nrm, sm, idx, uv: geo.attributes.uv ? geo.attributes.uv.array : null, n, bb: geo.boundingBox, edges: {} };
  UNIT.set(geo, r);
  return r;
}
function edgesOf(geo, u, angle) {
  return u.edges[angle] || (u.edges[angle] = new THREE.EdgesGeometry(geo, angle).attributes.position.array);
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3();
const _c1 = [0, 0, 0], _c2 = [0, 0, 0];

class Kit {
  constructor(film, ink = 0x14161c) {
    this.film = film; this.inkRGB = rgb(ink); this.rand = rng(1234);
    this.p = []; this.n = []; this.sm = []; this.c = []; this.ink = []; this.m = []; this.m2 = []; this.an = []; this.uv = []; this.i = []; this.v = 0;
    this.lp = []; this.lc = []; this.lo = []; this.la = []; this.hasInk = false;
  }
  /* o: p, r, s (position, rotation, scale); color, color2 (vertical gradient); ink (outline weight, 0 none); edge (crease angle or false);
     rust, mottle, glow, tex (an Atlas rect), boards, snow, flick, wet; anim {k, amp, phase, w | axis} */
  add(geo, o = {}) {
    const u = prep(geo), p = o.p || [0, 0, 0], r = o.r || [0, 0, 0], s = o.s || [1, 1, 1];
    _e.set(r[0], r[1], r[2]); _q.setFromEuler(_e); _p.set(p[0], p[1], p[2]); _s.set(s[0], s[1], s[2]);
    _m.compose(_p, _q, _s); _nm.getNormalMatrix(_m);
    const c1 = rgb(o.color ?? 0x888888), c2 = o.color2 != null ? rgb(o.color2) : c1;
    const inkW = this.film ? 0 : (o.ink ?? 1), reg = this.rand();
    if (inkW > 0) this.hasInk = true;
    const an = o.anim || null, bb = u.bb, ysp = (bb.max.y - bb.min.y) || 1;
    const rect = o.tex || null, base = this.v;
    const axis = an && an.axis, asp = axis ? ((bb.max[axis] - bb.min[axis]) || 1) : 1;
    const aw = (x, y, z) => !an ? 0 : an.axis ? ((axis === 'x' ? x : axis === 'y' ? y : z) - bb.min[axis]) / asp : (an.w ?? 1);
    for (let i = 0; i < u.n; i++) {
      const x = u.pos[i * 3], y = u.pos[i * 3 + 1], z = u.pos[i * 3 + 2];
      _n.set(x, y, z).applyMatrix4(_m); this.p.push(_n.x, _n.y, _n.z);
      _n.set(u.nrm[i * 3], u.nrm[i * 3 + 1], u.nrm[i * 3 + 2]).applyMatrix3(_nm).normalize(); this.n.push(_n.x, _n.y, _n.z);
      _n.set(u.sm[i * 3], u.sm[i * 3 + 1], u.sm[i * 3 + 2]).applyMatrix3(_nm).normalize(); this.sm.push(_n.x, _n.y, _n.z);
      const t = (y - bb.min.y) / ysp;
      this.c.push(c1[0] + (c2[0] - c1[0]) * t, c1[1] + (c2[1] - c1[1]) * t, c1[2] + (c2[2] - c1[2]) * t);
      this.ink.push(inkW, reg);
      this.m.push(o.rust ?? 0, o.mottle ?? 0.6, o.glow ?? 0, rect ? 1 : 0);
      this.m2.push(o.boards ?? 0, o.snow ?? 0, o.flick ?? 0, o.wet ?? 0);
      this.an.push(an ? an.k : 0, an ? an.amp : 0, an ? (an.phase ?? 0) : 0, aw(x, y, z));
      if (rect && u.uv) this.uv.push(rect.u0 + u.uv[i * 2] * (rect.u1 - rect.u0), rect.v0 + u.uv[i * 2 + 1] * (rect.v1 - rect.v0));
      else this.uv.push(0, 0);
    }
    for (let i = 0; i < u.idx.length; i++) this.i.push(base + u.idx[i]);
    this.v += u.n;
    const ea = o.edge === undefined ? 38 : o.edge;
    if (ea !== false && inkW > 0) {
      const e = edgesOf(geo, u, ea);
      for (let i = 0; i < e.length; i += 3) {
        const x = e[i], y = e[i + 1], z = e[i + 2];
        _n.set(x, y, z).applyMatrix4(_m);
        for (let d = 0; d < 2; d++) {
          this.lp.push(_n.x, _n.y, _n.z); this.lc.push(this.inkRGB[0], this.inkRGB[1], this.inkRGB[2]); this.lo.push(d);
          this.la.push(an ? an.k : 0, an ? an.amp : 0, an ? (an.phase ?? 0) : 0, aw(x, y, z));
        }
      }
    }
    return this;
  }
  box(w, h, d, p, o = {}) { return this.add(G.box, { ...o, p, s: [w, h, d] }); }
  /* a bottom radius, top radius, height */
  cyl(rb, rt, h, p, o = {}, seg = 14) { return this.add(cylGeo(rb, rt, h, seg), { ...o, p }); }
  sphere(r, p, o = {}) { return this.add(G.sphere, { ...o, p, s: [r, r, r] }); }
  /* a tapered limb from point a to point b */
  limb(a, b, ra, rb, o = {}, seg = 6) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], len = Math.hypot(dx, dy, dz) || 1e-3;
    _n.set(dx / len, dy / len, dz / len);
    _q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), _n); _e.setFromQuaternion(_q);
    return this.add(cylGeo(ra, rb, len, seg), { ...o, p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], r: [_e.x, _e.y, _e.z] });
  }
  /* a hairline (wire, twig); colour in hex; fades with the fog */
  line(a, b, color, an) {
    const c = rgb(color);
    for (const q of [a, b]) {
      this.lp.push(q[0], q[1], q[2]); this.lc.push(c[0], c[1], c[2]); this.lo.push(0);
      this.la.push(an ? an.k : 0, an ? an.amp : 0, an ? an.phase ?? 0 : 0, an ? an.w ?? 1 : 0);
    }
  }
  build(mats) {
    const g = new THREE.Group();
    if (this.v) {
      const geo = new THREE.BufferGeometry();
      const F = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n);
      geo.setAttribute('position', F(this.p, 3)); geo.setAttribute('normal', F(this.n, 3)); geo.setAttribute('aSmooth', F(this.sm, 3));
      geo.setAttribute('aCol', F(this.c, 3)); geo.setAttribute('aInk', F(this.ink, 2)); geo.setAttribute('aMat', F(this.m, 4));
      geo.setAttribute('aMat2', F(this.m2, 4)); geo.setAttribute('aAnim', F(this.an, 4)); geo.setAttribute('uv', F(this.uv, 2));
      geo.setIndex(this.v > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
      geo.computeBoundingSphere();
      const fill = new THREE.Mesh(geo, mats.fill); fill.frustumCulled = false; g.add(fill);
      if (this.hasInk) { const hull = new THREE.Mesh(geo, mats.hull); hull.frustumCulled = false; g.add(hull); }
    }
    if (this.lp.length) {
      const lg = new THREE.BufferGeometry();
      lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.lp), 3));
      lg.setAttribute('aCol', new THREE.BufferAttribute(new Float32Array(this.lc), 3));
      lg.setAttribute('aOff', new THREE.BufferAttribute(new Float32Array(this.lo), 1));
      lg.setAttribute('aAnim', new THREE.BufferAttribute(new Float32Array(this.la), 4));
      const ls = new THREE.LineSegments(lg, mats.line); ls.frustumCulled = false; g.add(ls);
    }
    this.p = this.n = this.sm = this.c = this.ink = this.m = this.m2 = this.an = this.uv = this.i = this.lp = this.lc = this.lo = this.la = null;
    return g;
  }
}

/* unit shapes, built once */
const G = { box: new THREE.BoxGeometry(1, 1, 1), sphere: new THREE.SphereGeometry(1, 14, 10), plane: new THREE.PlaneGeometry(1, 1) };
const _cyl = new Map();
function cylGeo(rb, rt, h, seg) {
  const k = [rb, rt, h, seg].join(':');
  return _cyl.get(k) || _cyl.set(k, new THREE.CylinderGeometry(rt, rb, h, seg, 1)).get(k);
}
/* a gable roof / house top: base 1 wide, 1 deep, ridge along z, apex at height 1 */
function prismGeo() {
  const a = [-.5, 0, .5], b = [.5, 0, .5], c = [0, 1, .5], d = [-.5, 0, -.5], e = [.5, 0, -.5], f = [0, 1, -.5];
  const tris = [a, b, c, e, d, f, a, c, d, c, f, d, b, e, c, c, e, f, a, d, b, b, d, e];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(tris.flat()), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(tris.length * 2), 2));
  g.computeVertexNormals();
  return g;
}
G.prism = prismGeo();

/* ---------- Atlas: one canvas for every sign and window, shared by the whole kit ---------- */
class Atlas {
  constructor(size) {
    this.size = size; this.cv = canvas(size, size); this.x = this.cv.getContext('2d');
    this.cx = 6; this.cy = 6; this.row = 0; this.rand = rng(99);
  }
  alloc(w, h) {
    if (this.cx + w + 6 > this.size) { this.cx = 6; this.cy += this.row + 6; this.row = 0; }
    const r = { x: this.cx, y: this.cy, w, h };
    this.cx += w + 6; this.row = Math.max(this.row, h);
    const S = this.size;
    r.u0 = r.x / S; r.u1 = (r.x + w) / S; r.v1 = 1 - r.y / S; r.v0 = 1 - (r.y + h) / S;
    return r;
  }
  texture() {
    const t = new THREE.CanvasTexture(this.cv);
    t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
    return t;
  }
}
/* A hand-lettered board: wobbly border, each letter a little off its line, dark outline offset from the fill. */
function sign(atlas, text, o) {
  const { w, h } = o, r = atlas.alloc(w, h), x = atlas.x, rand = atlas.rand;
  x.save(); x.translate(r.x, r.y); x.beginPath(); x.rect(0, 0, w, h); x.clip();
  x.fillStyle = css(o.bg); x.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(${o.fade ?? '255,255,255'},${0.03 + rand() * 0.07})`; x.fillRect(rand() * w, rand() * h, 10 + rand() * 90, 4 + rand() * 20); }
  const lines = text.split('|'), lh = (h - 2 * (o.pad ?? 14)) / lines.length;
  lines.forEach((ln, li) => {
    const avail = w - 2 * (o.pad ?? 14) - 8;
    let fs = Math.min(lh * 0.92, avail / (ln.length * 0.7)), widths, total;
    for (let k = 0; k < 3; k++) {
      x.font = `900 ${fs}px Impact, "Arial Black", "Arial Narrow", sans-serif`; x.textBaseline = 'middle';
      widths = [...ln].map((ch) => x.measureText(ch).width + fs * 0.1); total = widths.reduce((a, b) => a + b, 0);
      if (total <= avail) break;
      fs *= avail / total * 0.98;
    }
    let cx = (w - total) / 2;
    const cy = (o.pad ?? 14) + lh * (li + 0.5);
    [...ln].forEach((ch, i) => {
      const jx = (rand() - 0.5) * fs * 0.03, jy = (rand() - 0.5) * fs * 0.05, rot = (rand() - 0.5) * 0.05;
      x.save(); x.translate(cx + widths[i] / 2 + jx, cy + jy); x.rotate(rot);
      x.textAlign = 'center'; x.fillStyle = css(o.fg); x.fillText(ch, 0, 0);
      x.restore(); cx += widths[i];
    });
  });
  x.lineWidth = o.border ?? 7; x.strokeStyle = css(o.edge ?? 0x1a1a1a);
  x.beginPath();
  const b = (o.border ?? 7) / 2 + 1;
  x.moveTo(b, b + rand() * 3); x.lineTo(w * 0.5, b + rand() * 3); x.lineTo(w - b, b + rand() * 3); x.lineTo(w - b, h - b); x.lineTo(w * 0.5, h - b - rand() * 3); x.lineTo(b + rand() * 3, h - b); x.closePath(); x.stroke();
  x.restore();
  return r;
}

/* ---------- sky: one fullscreen triangle at the far plane, drawn after the geometry so covered pixels cost nothing ---------- */
function skyMesh(ctx, chunk) {
  const U = { uFwd: { value: new THREE.Vector3() }, uRight: { value: new THREE.Vector3() }, uUp: { value: new THREE.Vector3() }, uTime: ctx.look.uTime, ...chunk.uniforms };
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: U, defines: { OCT: ctx.low ? 3 : 5 }, depthWrite: false, depthTest: true,
    vertexShader: 'varying vec2 vN; void main(){ vN = position.xy; gl_Position = vec4(position.xy, 1., 1.); }',
    fragmentShader: `uniform vec3 uFwd, uRight, uUp; uniform float uTime; varying vec2 vN; ${GLSL} ${chunk.glsl}
      void main(){ gl_FragColor = vec4(skyColor(normalize(uFwd + uRight * vN.x + uUp * vN.y)), 1.); }`
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 10;
  const e = new THREE.Matrix4();
  ctx.skies.push({
    sync(cam) {
      const proj = cam.projectionMatrix.elements;
      e.copy(cam.matrixWorld);
      U.uRight.value.setFromMatrixColumn(e, 0).multiplyScalar(1 / proj[0]);
      U.uUp.value.setFromMatrixColumn(e, 1).multiplyScalar(1 / proj[5]);
      U.uFwd.value.setFromMatrixColumn(e, 2).multiplyScalar(-1)
        .addScaledVector(U.uRight.value, proj[8]).addScaledVector(U.uUp.value, proj[9]);
    }
  });
  return mesh;
}

/* ---------- a painted cumulus: shade, mid and lit layers per bubble, then loose brush dabs (painterly-canvas method) ---------- */
function paintCumulus(w, h, seed, pal, opt = {}) {
  const c = canvas(w, h), x = c.getContext('2d'), rand = rng(seed), k = w / 1024;
  const base = h * 0.9, tower = opt.tower ?? 1, cx = w * (opt.cx ?? 0.5), spread = w * 0.3 * (opt.wide ?? 1);
  const R0 = h * (opt.r0 ?? 0.2), rows = opt.rows ?? 5, cols = opt.cols ?? 4;
  const lobes = [];
  for (let j = 0; j < rows; j++) {
    const f = rows === 1 ? 0 : j / (rows - 1), y = base - R0 * 0.55 - f * h * 0.6 * tower, hw = spread * (1 - 0.74 * Math.pow(f, 0.85));
    const rowR = R0 * (1 - f * 0.5), n = Math.max(2, Math.round((2 * hw) / (rowR * 0.95)) + 1 + (opt.extra ?? 0));
    for (let i = 0; i < n; i++) {
      const u = (i / (n - 1)) * 2 - 1, r = rowR * (0.78 + rand() * 0.6);
      lobes.push({ x: cx + u * hw + (rand() - 0.5) * r * 0.6, y: y + (rand() - 0.5) * r * 0.45, r, big: true });
    }
  }
  const parents = lobes.slice();
  for (const b of parents) for (let i = 0, n = 2 + ((rand() * 3) | 0); i < n; i++) {
    const a = -Math.PI * (0.04 + rand() * 0.92), r = b.r * (0.26 + rand() * 0.3);
    lobes.push({ x: b.x + Math.cos(a) * b.r * 0.84, y: b.y + Math.sin(a) * b.r * 0.84, r });
  }
  lobes.forEach((b) => { b.j = Array.from({ length: 22 }, () => 1 + (rand() - 0.5) * 0.12); });
  const blob = (b, s, dx, dy) => {
    x.beginPath();
    for (let i = 0; i <= 22; i++) {
      const a = (i / 22) * TAU, rr = b.r * s * b.j[i % 22];
      const px = b.x + dx + Math.cos(a) * rr, py = b.y + dy + Math.sin(a) * rr;
      if (i) x.lineTo(px, py); else x.moveTo(px, py);
    }
    x.closePath();
  };
  const order = (list) => list.sort((p, q) => p.y - q.y);
  const paint = (b) => {
    x.save(); blob(b, 1, 0, 0); x.clip();
    x.fillStyle = css(pal.shade); x.fillRect(b.x - b.r * 1.3, b.y - b.r * 1.3, b.r * 2.6, b.r * 2.6);
    x.filter = 'blur(' + (1.2 * k).toFixed(1) + 'px)';
    x.fillStyle = css(pal.mid); blob(b, 0.95, -0.18 * b.r, -0.23 * b.r); x.fill();
    x.fillStyle = css(pal.lit); blob(b, 0.74, -0.27 * b.r, -0.35 * b.r); x.fill();
    if (pal.warm) { x.fillStyle = css(pal.warm) + '66'; blob(b, 0.55, -0.34 * b.r, -0.42 * b.r); x.fill(); }
    x.restore(); x.filter = 'none';
  };
  order(lobes.filter((b) => b.big)).forEach(paint);
  order(lobes.filter((b) => !b.big)).forEach(paint);
  x.lineCap = 'round';
  for (const b of lobes) {
    const n = b.big ? 14 : 6;
    for (let i = 0; i < n; i++) {
      const a = rand() * TAU, px = b.x + Math.cos(a) * b.r * (0.78 + rand() * 0.2), py = b.y + Math.sin(a) * b.r * (0.78 + rand() * 0.2);
      const lightSide = Math.cos(a) * -0.6 + Math.sin(a) * -0.8 > 0.1, ta = a + Math.PI / 2 + (rand() - 0.5) * 0.5, len = (6 + rand() * b.r * 0.35) * (0.6 + 0.4 * k);
      x.strokeStyle = css(lightSide ? pal.lit : pal.shade) + (lightSide ? '99' : '66'); x.lineWidth = (2 + rand() * 4) * k;
      x.beginPath(); x.moveTo(px - Math.cos(ta) * len * 0.5, py - Math.sin(ta) * len * 0.5); x.lineTo(px + Math.cos(ta) * len * 0.5, py + Math.sin(ta) * len * 0.5); x.stroke();
    }
  }
  x.globalCompositeOperation = 'source-atop';
  const bs = x.createLinearGradient(0, h * 0.5, 0, h * 0.92);
  bs.addColorStop(0, css(pal.shade) + '00'); bs.addColorStop(1, css(pal.shade) + 'cc');
  x.fillStyle = bs; x.fillRect(0, 0, w, h);
  x.globalCompositeOperation = 'source-over';
  const inkC = css(pal.ink ?? 0x2a4258);
  x.strokeStyle = inkC + 'aa'; x.lineWidth = 2.4 * Math.max(0.7, k);
  for (const b of parents.filter((q) => q.r > R0 * 0.5).slice(0, opt.ink ?? 9)) {
    const a0 = Math.PI * (0.02 + rand() * 0.25), a1 = a0 + Math.PI * (0.35 + rand() * 0.3);
    x.beginPath(); x.arc(b.x, b.y, b.r * (0.99 + rand() * 0.03), a0, a1); x.stroke();
  }
  x.globalCompositeOperation = 'destination-out';
  const fade = x.createLinearGradient(0, h * 0.89, 0, h * 0.93);
  fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,1)');
  x.fillStyle = fade; x.fillRect(0, h * 0.89, w, h * 0.11);
  x.globalCompositeOperation = 'source-over';
  return c;
}
function cloudMesh(cv, w, h, op = 1) {
  const t = new THREE.CanvasTexture(cv); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
    uniforms: { uMap: { value: t }, uOp: { value: op } }, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform sampler2D uMap; uniform float uOp; varying vec2 vUv; void main(){ vec4 t = texture2D(uMap, vUv); gl_FragColor = vec4(t.rgb, t.a * uOp); }'
  }));
  m.frustumCulled = false; m.renderOrder = 4;
  return m;
}

/* ---------- the post pass: one render target, one shader ---------- */
const PENCIL = /* glsl */`
  uniform sampler2D tDiffuse;
  uniform vec2 uPage;
  uniform vec4 uSheet;
  uniform float uSeed, uDraw, uNight;
  varying vec2 vUv;
  ${GLSL}

  float luminance(vec2 uv) { return dot(texture2D(tDiffuse, uv).rgb, vec3(.2126, .7152, .0722)); }

  float hatch(vec2 p, vec2 axis, float spacing, float salt) {
    vec2 xy = vec2(dot(p, axis), dot(p, vec2(-axis.y, axis.x)));
    float row = floor(xy.y / spacing + .5);
    float offset = (h11(row + salt) - .5) * 1.25;
    float bend = (vn(vec2(xy.x * .033 + salt, row)) - .5) * 1.7;
    float pressure = vn(vec2(xy.x * .064 + salt + h11(row) * 6., row * 1.71));
    float line = abs(xy.y - row * spacing + offset + bend);
    float taper = smoothstep(.32, .77, pressure);
    float width = mix(.38, .61, taper);
    float aa = clamp(fwidth(xy.y) * .44, .30, .9);
    return (1. - smoothstep(max(0., width - aa), width + aa, line)) * taper;
  }

  float reveal(float first, float last, float region) {
    return smoothstep(first, last, uDraw) * smoothstep(0., .16, uDraw - mix(first, last - .16, region));
  }

  void main() {
    vec2 p = vUv * uSheet.xy + uSheet.zw;
    float tooth = h21(floor(p));
    float paper = mix(242., 23., uNight) / 255. + (tooth - .5) * .012;
    float pencil = mix(31., 236., uNight) / 255.;
    if (uDraw <= 0.) { gl_FragColor = vec4(vec3(paper), 1.); return; }

    vec2 bp = p * .35;
    vec2 boil = (vec2(vn(bp + uSeed), vn(bp.yx - uSeed + 17.)) - .5) * 1.4;
    vec2 uv = vUv + boil / uSheet.xy;
    vec2 d = vec2(clamp(uPage.y / 900., .68, 1.45)) / uSheet.xy;
    float a = luminance(uv + vec2(-d.x, d.y));
    float b = luminance(uv + vec2(0., d.y));
    float c = luminance(uv + d);
    float l = luminance(uv - vec2(d.x, 0.));
    float r = luminance(uv + vec2(d.x, 0.));
    float e = luminance(uv - d);
    float f = luminance(uv - vec2(0., d.y));
    float g = luminance(uv + vec2(d.x, -d.y));
    float L = luminance(uv);
    vec2 sobel = vec2(c + 2. * r + g - a - 2. * l - e, a + 2. * b + c - e - 2. * f - g) * .25;
    float edge = smoothstep(mix(.029, .020, uNight), mix(.28, .23, uNight), length(sobel));
    float peak = max(L, max(b, max(l, max(r, f))));
    edge *= mix(1., mix(.74, 1., smoothstep(.03, .24, peak)), uNight);
    float grip = vn(p * .18 + 29.);
    edge *= (.35 + .65 * smoothstep(.13, .82, grip)) * (.79 + .21 * tooth);

    vec2 pageUv = p / uPage;
    float roll = vn(pageUv * vec2(13., 8.) + 5.);
    float n1 = clamp(.64 * pageUv.x + .36 * roll, 0., 1.);
    edge *= smoothstep(.43 * n1, .43 * n1 + .02, uDraw);
    float region = clamp(.52 * roll + .48 * (.76 * pageUv.x + .24 * (1. - pageUv.y)), 0., 1.);
    float tone = mix(smoothstep(.36, .97, 1. - L), smoothstep(.12, .81, L), uNight);
    float h1 = hatch(p, vec2(.7071, -.7071), 5.7, 3.) * smoothstep(.10, .68, tone) * reveal(.35, .70, region) * .81;
    float h2 = hatch(p, vec2(.7071, .7071), 6.4, 17.) * smoothstep(.42, .88, tone) * reveal(.55, .88, region) * .70;
    float late = reveal(.75, 1., region);
    float h3 = hatch(p, vec2(.9659, -.2588), 6.9, 29.) * smoothstep(.69, 1., tone) * late * .61;
    float smudge = tone * .15 * late * mix(.45, 1., vn(p * .052));
    float deposit = 1. - (1. - edge) * (1. - h1) * (1. - h2) * (1. - h3) * (1. - smudge);
    gl_FragColor = vec4(vec3(mix(paper, pencil, deposit)), 1.);
  }`;

class Pipeline {
  constructor(renderer, { film, low, poster, grade, look, night }) {
    this.r = renderer; this.inkK = grade.inkK ?? 1; this.film = film; this.low = low; this.look = look; this.rt = null; this.sz = new THREE.Vector2();
    this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const gr = grade;
    this.mat = new THREE.ShaderMaterial({
      defines: { OCT: 3, ...(low ? { LOW: 1 } : {}) },
      uniforms: {
        tDiffuse: { value: null }, uPage: { value: new THREE.Vector2() }, uSheet: { value: new THREE.Vector4() }, uRes: { value: new THREE.Vector2(1, 1) }, uTime: look.uTime,
        uSeed: look.uSeed, uDraw: { value: 0.62 }, uNight: { value: night ? 1 : 0 },
        uGrain: { value: gr.grain * (poster ? 0.2 : 1) }, uHalo: { value: gr.halo ?? 0 }, uVig: { value: gr.vig }, uSat: { value: gr.sat ?? 1 },
        uCA: { value: gr.ca ?? 0.002 }, uLift: { value: v3(gr.lift ?? 0) }, uHi: { value: v3(gr.hi ?? 0xffffff) },
        uHaloCol: { value: v3(gr.haloCol ?? 0xff6a4a) }, uCross: { value: gr.cross ?? 0 }
      },
      depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: !film ? PENCIL : /* glsl */`
        uniform sampler2D tDiffuse; uniform vec2 uRes; uniform float uTime, uGrain, uHalo, uVig, uSat, uCA, uCross;
        uniform vec3 uLift, uHi, uHaloCol; varying vec2 vUv;
        ${GLSL}
        void main(){
          vec2 uv = vUv, cen = uv - .5, pp = uv * uRes;
          #ifdef LOW
            vec3 c = texture2D(tDiffuse, uv).rgb;
          #else
            vec2 ca = cen * uCA;
            vec3 c = vec3(texture2D(tDiffuse, uv + ca).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - ca).b);
          #endif
            #ifndef LOW
              float edge = smoothstep(.1, .4, dot(cen, cen) * 1.6);
              c = mix(c, textureLod(tDiffuse, uv, 1.3 + edge * .9).rgb, .3 + edge * .45);
              vec3 gl = textureLod(tDiffuse, uv, 3.).rgb * .55 + textureLod(tDiffuse, uv, 5.).rgb * .45;
              float hl = smoothstep(.45, .9, max(gl.r, max(gl.g, gl.b)));
              c += uHaloCol * (gl * .6 + .1) * hl * uHalo;
            #endif
            float L = dot(c, vec3(.299, .587, .114));
            c = mix(vec3(L), c, uSat);
            c *= mix(vec3(1.), uHi, smoothstep(.2, .85, L));
            c = mix(c, c * .84 + uLift, 1. - smoothstep(0., .6, L));
            c = mix(c, c * c * (3. - 2. * c), .4);
            c = mix(c, (1. - exp(-c * 2.3)) * 1.1, .5 * smoothstep(.45, .95, L));
            float cr = 1. - smoothstep(.06, .5, L);
            c = mix(c, c * vec3(.9, 1., 1.14) + vec3(-.012, .008, .03), cr * uCross);
            c += vec3(.034, .004, -.026) * smoothstep(.5, 1., L) * uCross;
            float fr = floor(uTime * 24.);
            float gs = max(1., uRes.y / 560.);
            vec2 gp = floor(pp / gs);
            float gn = h21(gp + fr * 7.13) + h21(floor(gp * .6) + fr * 3.71) - 1.;
            c += gn * uGrain * (.45 + .55 * (1. - abs(L - .5) * 1.6)) * vec3(1., .96, 1.04);
            vec2 vc = cen * vec2(1., .85);
            c *= 1. - uVig * dot(vc, vc) * 2.2;
            c += step(.9996, h21(floor(pp * .5) + fr)) * .12;
          gl_FragColor = vec4(clamp(c, 0., 1.), 1.);
        }`
    });
    const mesh = new THREE.Mesh(g, this.mat); mesh.frustumCulled = false; this.scene.add(mesh); this.mesh = mesh;
  }
  sync() {
    this.r.getDrawingBufferSize(this.sz);
    const w = Math.max(2, Math.floor(this.sz.x)), h = Math.max(2, Math.floor(this.sz.y));
    if (this.rt && this.rt.width === w && this.rt.height === h) return;
    if (this.rt) this.rt.dispose();
    const mips = this.film && !this.low;
    this.rt = new THREE.WebGLRenderTarget(w, h, {
      samples: this.low ? 0 : 4, depthBuffer: true, stencilBuffer: false, generateMipmaps: mips,
      minFilter: mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter, type: THREE.UnsignedByteType
    });
    this.mat.uniforms.tDiffuse.value = this.rt.texture;
    this.mat.uniforms.uRes.value.set(w, h);
  }
  render(scene, camera, sheet) {
    this.sync();
    const U = this.mat.uniforms;
    if (sheet) {
      U.uPage.value.set(sheet.width, sheet.height);
      U.uSheet.value.set(sheet.w, sheet.h, sheet.x, sheet.height - sheet.y - sheet.h);
    } else {
      U.uPage.value.copy(U.uRes.value);
      U.uSheet.value.set(this.rt.width, this.rt.height, 0, 0);
    }
    const L = this.look, h = this.rt.height;
    L.uPx.value = 2 / (camera.projectionMatrix.elements[5] * h);
    L.uInkPx.value = Math.min(4.6, Math.max(2.0, 3.4 * U.uPage.value.y / 900)) * this.inkK * h / U.uSheet.value.y;
    const r = this.r;
    r.setRenderTarget(this.rt); r.clear(); r.render(scene, camera);
    r.setRenderTarget(null); r.render(this.scene, this.cam);
  }
  dispose() { if (this.rt) this.rt.dispose(); this.mat.dispose(); this.mesh.geometry.dispose(); }
}

/* =========================================================================
   Sea: the sky chunk and the swell mesh used by families/bosphorus.js
   ========================================================================= */

const SEA_SKY = /* glsl */`
  uniform vec3 uSkyTop, uSkyMid, uSkyHor, uSunCol, uSunDir; uniform float uSunK;
  vec3 skyColor(vec3 d){
    float h = clamp(d.y, 0., 1.);
    vec3 c = mix(uSkyHor, uSkyMid, smoothstep(0., .2, h));
    c = mix(c, uSkyTop, smoothstep(.12, .8, h));
    vec2 q = d.xz / (d.y + .25);
    c *= 1. + (fbm(vec2(q.x * 1.3, q.y * 6. + uTime * .01)) - .5) * .16;
    c += uSunCol * uSunK * pow(max(dot(d, normalize(uSunDir)), 0.), 7.);
    return c;
  }`;

function seaMesh(ctx) {
  const { P, low, look } = ctx;
  const g = new THREE.PlaneGeometry(520, 420, low ? 36 : 84, low ? 24 : 52); g.rotateX(-Math.PI / 2); g.translate(0, 0, -100);
  const U = { ...look, uDeep: { value: v3(P.seaDeep) }, uMid: { value: v3(P.seaMid) }, uLight: { value: v3(P.seaLight) }, uSeaInk: { value: v3(P.seaInk) }, uHaze: { value: v3(P.haze) } };
  return new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: U, defines: { OCT: 3 },
    vertexShader: /* glsl */`
      uniform float uTime; varying vec3 vW;
      float swell(vec2 p, float t){ return sin(p.x * .21 + t * .55) * .34 + sin(p.y * .17 - t * .45 + p.x * .05) * .3 + sin((p.x - p.y) * .43 + t * .9) * .1; }
      void main(){ vec3 p = position; p.y += swell(p.xz, uTime) * (.4 + .6 * smoothstep(10., 60., length(p.xz))); vW = (modelMatrix * vec4(p, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uFogNear, uFogFar; uniform vec3 uDeep, uMid, uLight, uSeaInk, uHaze;
      varying vec3 vW; ${GLSL}
      void main(){
        float dist = length(vW - cameraPosition), far = smoothstep(40., 190., dist);
        vec2 p = vW.xz;
        float n = fbm(p * .045 + vec2(uTime * .01, 0.));
        vec3 col = mix(uDeep, uMid, smoothstep(.36, .7, n));
        float w = sin(p.y * .85 + sin(p.x * .33 + uTime * .3) * 1.3 + uTime * .5) + .6 * sin(p.y * 1.7 - p.x * .4 - uTime * .4);
        float aa = fwidth(w) * .8;
        float r1 = 1. - smoothstep(0., .17 + aa, abs(w - .9));
        float m1 = step(.5, vn(p * vec2(.5, .9) + 3.));
        col = mix(col, uLight, r1 * m1 * .85 * (1. - far * .8));
        float r2 = 1. - smoothstep(0., .13 + aa, abs(w + .75));
        float m2 = step(.55, vn(p * vec2(.4, .8) + 11.));
        col = mix(col, uSeaInk, r2 * m2 * .75 * (1. - far * .7));
        vec2 q = abs(p - vec2(0., 0.)) - vec2(5.5, 3.9);
        float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.);
        float ring = 1. - smoothstep(0., .09 + aa, abs(d - .55 - .18 * sin(uTime * .8 + d * 3.)));
        ring = max(ring, 1. - smoothstep(0., .07 + aa, abs(d - 1.25 - .2 * sin(uTime * .6))));
        col = mix(col, vec3(.96, .98, .97), ring * step(.35, vn(p * 2.1 + uTime * .1)) * .9);
        col *= 1. - .38 * smoothstep(1.4, 0., d);
        col = mix(col, uHaze, far * .9);
        col += (h21(gl_FragCoord.xy) - .5) * .012;
        gl_FragColor = vec4(col, 1.);
      }`
  }));
}

/* ---------- colour and tree helpers ---------- */

function tint(hex, k) {
  const c = rgb(hex).map((v) => Math.max(0, Math.min(255, Math.round(v * k * 255))));
  return (c[0] << 16) | (c[1] << 8) | c[2];
}

/* a bare tree: thick limbs as tubes, twigs as hairlines */
function bareTree(K, x, z, h, seed, depth, col) {
  const r = rng(seed);
  const go = (p, dir, len, rad, d) => {
    const e = [p[0] + dir[0] * len, p[1] + dir[1] * len, p[2] + dir[2] * len];
    if (d <= 2) K.limb(p, e, rad, rad * 0.7, { color: col, ink: 0, mottle: 0.2, edge: false }, 5);
    else K.line(p, e, col);
    if (d >= depth) return;
    const kids = d === 0 ? 4 : 2 + (r() < 0.6 ? 1 : 0) + (d < 3 && r() < 0.4 ? 1 : 0);
    for (let i = 0; i < kids; i++) {
      const t = d === 0 ? 0.5 + 0.5 * (i / kids) + r() * 0.08 : 0.5 + r() * 0.5, sp = d === 0 ? 0.8 : 0.62;
      const q = [p[0] + (e[0] - p[0]) * t, p[1] + (e[1] - p[1]) * t, p[2] + (e[2] - p[2]) * t];
      let n = [dir[0] * 0.45 + (r() - 0.5) * 2 * sp, dir[1] * 0.5 + 0.3 + r() * 0.15, dir[2] * 0.45 + (r() - 0.5) * 2 * sp];
      const l = Math.hypot(n[0], n[1], n[2]); n = [n[0] / l, n[1] / l, n[2] / l];
      go(q, n, len * (d === 0 ? 0.58 : 0.7) * (0.8 + r() * 0.4), rad * 0.6, d + 1);
    }
  };
  go([x, 0, z], [(r() - 0.5) * 0.1, 1, (r() - 0.5) * 0.1], h * 0.42, h * 0.032, 0);
}

function conifer(K, x, z, h, col, r) {
  K.cyl(0.32, 0.2, h * 0.34, [x, h * 0.17, z], { color: 0x2a1c24, ink: 0, edge: false }, 6);
  const tiers = 13;
  for (let i = 0; i < tiers; i++) {
    const f = i / (tiers - 1), rr = (1 - f * 0.94) * h * 0.29 * (0.88 + r() * 0.24), ch = h * (0.15 - f * 0.05), y = h * 0.16 + f * h * 0.8;
    const jx = (r() - 0.5) * 0.3, jz = (r() - 0.5) * 0.3, sx = 0.85 + r() * 0.3, sz = 0.85 + r() * 0.3;
    if (i < tiers - 2) K.add(new THREE.ConeGeometry(rr * 1.14, ch * 0.6, 9), { p: [x + jx * 0.5, y + ch * 0.1, z + jz * 0.5], s: [sx, 1, sz], r: [0, r() * 6.28, 0], color: tint(col, 0.62 + 0.2 * r()), mottle: 1, snow: 0.15, ink: 0, edge: false });
    K.add(new THREE.ConeGeometry(rr, ch, 8), { p: [x + jx, y + ch / 2, z + jz], s: [sx, 1, sz], r: [(r() - 0.5) * 0.1, r() * 6.28, (r() - 0.5) * 0.1], color: tint(col, 0.9 + 0.3 * r()), mottle: 1, snow: 0.16, ink: 0, edge: false });
  }
}

/* =========================================================================
   Shared helpers for the family modules
   ========================================================================= */
/* draw into a fresh atlas rect: draw(ctx2d, w, h, rand) */
function art(atlas, w, h, draw) {
  const r = atlas.alloc(w, h), x = atlas.x;
  x.save(); x.translate(r.x, r.y); x.beginPath(); x.rect(0, 0, w, h); x.clip();
  draw(x, w, h, atlas.rand); x.restore();
  return r;
}
const flat = (K, rect, p, s, o = {}) => K.add(G.plane, { p, s: [s[0], s[1], 1], r: o.r, tex: rect, ink: 0, edge: false, mottle: 0, glow: o.glow, flick: o.flick });
const inkMats = (ctx, atlasTex) => ({ fill: fillMaterial(ctx.look, ctx.P, atlasTex, ctx.low, null), hull: hullMaterial(ctx.look), line: lineMaterial(ctx.look) });
/* a slanted slab running from (zA, yA) to (zB, yB), x0 .. x0 + w */
function slab(K, x, w, zA, yA, zB, yB, th, o) {
  const len = Math.hypot(zA - zB, yB - yA), a = Math.atan2(yB - yA, zA - zB);
  K.box(w, th, len, [x + w / 2, (yA + yB) / 2, (zA + zB) / 2], { ...o, r: [a, 0, 0] });
}
/* a sagging wire from a to b in short segments; k:2 sways it, fixed at both ends */
function wire(K, a, b, sag, col, ph, amp) {
  const n = 9; let prev = null;
  for (let i = 0; i <= n; i++) {
    const t = i / n, q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
    if (prev) K.line(prev, q, col, { k: 2, amp, phase: ph, w: Math.sin(Math.PI * (t - 0.05)) });
    prev = q;
  }
}
/* a small person from boxes; s scale; c = {skin, hair, top, legs, bag} */
function person(K, x, y, z, s, c, sway = 0.04, ph = 0) {
  const an = (w) => ({ k: 2, amp: sway, phase: ph, w });
  K.box(0.2 * s, 0.8 * s, 0.2 * s, [x - 0.1 * s, y + 0.4 * s, z], { color: c.legs, ink: 0.55, anim: an(0.05) });
  K.box(0.2 * s, 0.8 * s, 0.2 * s, [x + 0.12 * s, y + 0.4 * s, z], { color: c.legs, ink: 0.55, anim: an(0.05) });
  K.box(0.52 * s, 0.68 * s, 0.3 * s, [x, y + 1.14 * s, z], { color: c.top, ink: 0.55, anim: an(0.45) });
  K.box(0.15 * s, 0.6 * s, 0.15 * s, [x - 0.34 * s, y + 1.1 * s, z], { color: c.top, ink: 0.45, anim: an(0.5) });
  K.box(0.15 * s, 0.6 * s, 0.15 * s, [x + 0.34 * s, y + 1.1 * s, z], { color: c.top, ink: 0.45, anim: an(0.5) });
  if (c.bag) K.box(0.36 * s, 0.44 * s, 0.16 * s, [x, y + 1.18 * s, z - 0.2 * s], { color: c.bag, ink: 0.5, anim: an(0.45) });
  K.sphere(0.19 * s, [x, y + 1.66 * s, z], { color: c.skin, ink: 0.6, anim: an(0.9) });
  K.sphere(0.2 * s, [x, y + 1.72 * s, z - 0.03 * s], { color: c.hair, ink: 0.4, edge: false, anim: an(0.9) });
}
const GRADIENT_SKY = /* glsl */`
  uniform vec3 uSkyTop, uSkyHor, uSkyMid;
  vec3 skyColor(vec3 d){
    float h = clamp(d.y, 0., 1.);
    vec3 c = mix(uSkyHor, uSkyMid, smoothstep(0., .35, h));
    c = mix(c, uSkyTop, smoothstep(.25, .9, h));
    vec2 q = d.xz / (d.y + .3);
    c *= 1. + (fbm(vec2(q.x * .9, q.y * 5.)) - .5) * .12;
    return c;
  }`;
/* a soft translucent painted patch (light pools, sun bands): draw(ctx2d, w, h) on a canvas, shown as a plane */
function patchMesh(w, h, draw, pw, ph) {
  const cv = canvas(w, h); draw(cv.getContext('2d'), w, h);
  return cloudMesh(cv, pw, ph, 1);
}

function tintHex(h, k) { const c = rgb(h).map((v) => Math.max(0, Math.min(255, Math.round(v * k * 255)))); return (c[0] << 16) | (c[1] << 8) | c[2]; }

/* ---------- rounded boxes, leaves, rain planes ---------- */

/* a box with rounded edges: w x h x d, corner radius r; analytic normals so the ink hull follows the soft silhouette */
const _rb = new Map();
function rbox(w, h, d, r = 0.4) {
  const key = [w, h, d, r].join(':');
  if (_rb.has(key)) return _rb.get(key);
  const g = new THREE.BoxGeometry(1, 1, 1, 5, 5, 5), p = g.attributes.position, n = g.attributes.normal;
  const hx = w / 2, hy = h / 2, hz = d / 2, rr = Math.min(r, hx, hy, hz);
  const at = (c, half) => [-half, -half + rr * 0.35, -half + rr, half - rr, half - rr * 0.35, half][Math.round((c + 0.5) * 5)];
  const cl = (v, half) => Math.max(-half + rr, Math.min(half - rr, v));
  for (let i = 0; i < p.count; i++) {
    const x = at(p.getX(i), hx), y = at(p.getY(i), hy), z = at(p.getZ(i), hz);
    const ix = cl(x, hx), iy = cl(y, hy), iz = cl(z, hz);
    let dx = x - ix, dy = y - iy, dz = z - iz;
    const l = Math.hypot(dx, dy, dz);
    if (l > 1e-6) { dx /= l; dy /= l; dz /= l; p.setXYZ(i, ix + dx * rr, iy + dy * rr, iz + dz * rr); n.setXYZ(i, dx, dy, dz); }
    else p.setXYZ(i, x, y, z);
  }
  _rb.set(key, g);
  return g;
}
/* a pointed leaf, 1.3 wide and 2.6 long, lying in the XY plane with its stalk at the origin */
let _leaf = null;
function leafGeo() {
  if (_leaf) return _leaf;
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.bezierCurveTo(1.25, 0.1, 1.4, 1.6, 0.08, 2.6); s.bezierCurveTo(-0.2, 1.7, -1.3, 1.5, -1.2, 0.5); s.bezierCurveTo(-1.1, 0.1, -0.4, 0.05, 0, 0);
  _leaf = new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: false, curveSegments: 6 });
  _leaf.translate(0, 0, -0.035);
  const pp = _leaf.attributes.position;   // the blade droops towards its tip and cups a little across
  for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), y = pp.getY(i); pp.setZ(i, pp.getZ(i) + 0.08 * y * y + 0.12 * x * x); }
  _leaf.computeVertexNormals();
  return _leaf;
}
const _eu = new THREE.Euler(), _vv = new THREE.Vector3();
/* the point at local offset `off` from p under rotation r */
const offBy = (p, r, off) => { _vv.set(off[0], off[1], off[2]).applyEuler(_eu.set(r[0], r[1], r[2])); return [p[0] + _vv.x, p[1] + _vv.y, p[2] + _vv.z]; };

/* rain on the glass: beads that sit, and drops that run down leaving a trail; and thin streaks falling outside */
const RAIN_GLASS = /* glsl */`
  uniform float uTime; uniform vec2 uSize; varying vec2 vUv;
  ${GLSL}
  void main(){
    vec2 p = vUv * uSize;
    vec2 g = p * 2.6, id = floor(g), f = fract(g) - .5;
    float rn = h21(id + 4.);
    vec2 off = (vec2(h21(id + 3.1), h21(id + 7.7)) - .5) * .5;
    float d = length((f - off) * vec2(1., 1.2));
    float bead = (1. - smoothstep(.07, .12, d)) * step(.5, rn);
    float hl = (1. - smoothstep(0., .05, length(f - off - vec2(-.035, .045)))) * bead;
    float a = bead * .22 + hl * .55, rim = smoothstep(.07, .12, d) * (1. - smoothstep(.12, .15, d)) * step(.5, rn) * .25;
    for (int L = 0; L < 2; L++) {
      float wcol = L == 0 ? .62 : .41, ph = L == 0 ? 0. : 17.;
      float cx = floor(p.x / wcol), sd = h11(cx + ph);
      float xc = (cx + .5 + (sd - .5) * .5) * wcol, sp = .35 + sd * .6;
      float hy = uSize.y + 2. - mod(uTime * sp + sd * 40., uSize.y + 9.);
      float dx = abs(p.x - xc), dy = p.y - hy;
      float head = 1. - smoothstep(.05, .13, length(vec2(dx, dy * .55)));
      float trail = (1. - smoothstep(.0, .045, dx)) * step(0., dy) * (1. - smoothstep(0., 3.2 + sd * 3., dy));
      a += head * .55 + trail * .2 * step(.35, sd);
    }
    gl_FragColor = vec4(vec3(.8, .9, 1.) + rim, clamp(a + rim, 0., .85));
  }`;
const RAIN_FALL = /* glsl */`
  uniform float uTime; varying vec2 vUv;
  ${GLSL}
  void main(){
    float a = 0.;
    for (int L = 0; L < 3; L++) {
      float s = 38. + float(L) * 24.;
      vec2 q = vec2(vUv.x * s + vUv.y * s * .14, vUv.y * (4. + float(L) * 2.5) + uTime * (3.2 + float(L) * 1.3));
      vec2 id = floor(q); vec2 f = fract(q);
      float on = step(.62, h21(id + float(L) * 9.));
      float x0 = .3 + .4 * h21(id + 3.), line = (1. - smoothstep(0., .07, abs(f.x - x0))) * smoothstep(0., .25, f.y) * (1. - smoothstep(.6, 1., f.y));
      a += on * line * (.32 - float(L) * .06);
    }
    gl_FragColor = vec4(.78, .86, .95, a);
  }`;
function rainPlane(w, h, frag, uSize, ctx, order) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
    uniforms: { uTime: ctx.look.uTime, uSize: { value: new THREE.Vector2(...uSize) } }, transparent: true, depthWrite: false, defines: { OCT: 2 },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: frag
  }));
  m.frustumCulled = false; m.renderOrder = order;
  return m;
}

/* ---------- cloud banks and chimney smoke ---------- */

/* a long, low, layered cloud bank: soft bands stacked from a flat base, lit on top and shaded below, fading out at both ends and at the foot */
function paintBank(w, h, seed, pal, o = {}) {
  const c = canvas(w, h), x = c.getContext('2d'), r = rng(seed), k = w / 1024;
  const bands = o.bands ?? 4, base = h * (o.base ?? 0.84), rise = o.rise ?? 0.6, ry0 = o.ry0 ?? 14, ryk = o.ryk ?? 20, rxs = o.rx ?? 1;
  x.filter = 'blur(' + (1.6 * k).toFixed(1) + 'px)';
  for (let b = 0; b < bands; b++) {
    const f = bands === 1 ? 0 : b / (bands - 1), y = base - f * h * rise, len = w * (1 - f * 0.4) * (0.85 + r() * 0.15), cx = w * (0.5 + (r() - 0.5) * 0.16 * f);
    const n = Math.max(4, Math.round(len / (55 * k * rxs)));
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), px = cx - len / 2 + t * len + (r() - 0.5) * 36 * k, env = Math.pow(Math.sin(Math.PI * t), 0.55);
      const rx = (70 + r() * 90) * k * rxs, ry = ((ry0 + r() * ryk) * env + 3) * k, py = y - r() * ry * 0.5;
      const g = x.createLinearGradient(0, py - ry, 0, py + ry);
      g.addColorStop(0, css(pal.lit)); g.addColorStop(0.45, css(f < 0.34 ? pal.lit : pal.mid)); g.addColorStop(1, css(b === 0 ? pal.shade : pal.mid));
      x.fillStyle = g; x.beginPath(); x.ellipse(px, py, rx, ry, 0, 0, TAU); x.fill();
    }
  }
  x.filter = 'blur(' + (1.1 * k).toFixed(1) + 'px)'; x.lineCap = 'round';
  for (let i = 0; i < (o.strokes ?? 10); i++) {
    const sy = base - r() * h * rise, sx = w * (0.1 + r() * 0.8), len = (30 + r() * 110) * k;
    x.strokeStyle = css(i % 3 ? pal.lit : pal.shade) + (i % 3 ? '70' : '3c'); x.lineWidth = (2.5 + r() * 3) * k;
    x.beginPath(); x.moveTo(sx - len / 2, sy); x.lineTo(sx + len / 2, sy + (r() - 0.5) * 4 * k); x.stroke();
  }
  x.filter = 'none';
  if (pal.warm) { x.globalCompositeOperation = 'source-atop'; const wg = x.createLinearGradient(0, 0, 0, h); wg.addColorStop(0, css(pal.warm) + '66'); wg.addColorStop(0.7, css(pal.warm) + '00'); x.fillStyle = wg; x.fillRect(0, 0, w, h); }
  x.globalCompositeOperation = 'destination-in';
  const fx = x.createLinearGradient(0, 0, w, 0); fx.addColorStop(0, 'rgba(0,0,0,0)'); fx.addColorStop(0.2, 'rgba(0,0,0,1)'); fx.addColorStop(0.74, 'rgba(0,0,0,1)'); fx.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = fx; x.fillRect(0, 0, w, h);
  const fy = x.createLinearGradient(0, 0, 0, h); fy.addColorStop(0, 'rgba(0,0,0,1)'); fy.addColorStop(0.8, 'rgba(0,0,0,1)'); fy.addColorStop(0.97, 'rgba(0,0,0,0)'); fy.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = fy; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'source-over';
  return c;
}
/* a thin curl of smoke that rises from the chimney forever */
function smokeMesh(w, h, col, ctx) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
    uniforms: { uTime: ctx.look.uTime, uCol: { value: v3(col) } }, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uTime; uniform vec3 uCol; varying vec2 vUv;
      void main(){
        float y = vUv.y, t = y * 6.2 - uTime * .9;
        float cx = .5 + (sin(t) * .13 + sin(t * .47 + 1.3) * .1) * (.25 + y * 1.6);
        float wd = .02 + y * .05;
        float a = 1. - smoothstep(wd * .5, wd, abs(vUv.x - cx));
        float cx2 = .5 + (sin(t * .8 + 2.) * .12 + sin(t * .3) * .12) * (.25 + y * 1.6);
        a = max(a, (1. - smoothstep(wd * .35, wd * .7, abs(vUv.x - cx2))) * .6);
        a *= smoothstep(0., .06, y) * (1. - smoothstep(.5, 1., y)) * step(.18, fract(y * 5. - uTime * .35) + .35);
        gl_FragColor = vec4(uCol, a * .9);
      }` }));
  m.frustumCulled = false; m.renderOrder = 6;
  return m;
}

/* LOOKOUT-BEGIN */
/* =========================================================================
   Lookout (INK): a small timber studio on a grassy knoll above a sea of fog. Tall pines behind it, one birch gone gold
   beside it, a dry-stone wall across the slope, far ridges stepping back into the fog with a radio mast on one of them.
   dawn, day, night. Unit: 1 = about a metre. The knoll top is near y = 3.6, the fog surface near y = 0, the camera
   stands at z = 64 and looks at the studio, which sits a little right of centre (wide) or of the lower half (tall).
   ========================================================================= */
const LOOKOUT = {
  dawn: {
    ink: 0x17201b, clear: 0xcfc9c8, fog: 0xd6cdc8, fogNear: 100, fogFar: 540,
    light: 0xffe0c0, shade: 0x7f92b8, lightDir: [0.7, 0.3, 0.32], glow: 1, leafG: 0.3, winRefl: 0,
    skyTop: 0x86a5c8, skyMid: 0xbccddd, skyHor: 0xf4bd8c, sunCol: 0xffbe80, sunK: 1.0, sunDir: [0.14, 0.05, -1], sunDirT: [0.03, 0.06, -1], stars: 0, moonDir: [0, 0.09, -1], moonCol: 0xf4ecd0,
    shadow: [-4.4, -0.2, 3.4, 1.5, -3.6, 3.0, 0.9],
    fogLit: 0xf9dcc0, fogMid: 0xdccfcb, fogShade: 0xaab6c9, fogDeep: 0x8493b0, fogInk: 0x55667e, fogGlow: 0xffe0b4,
    pine: 0x2c4434, trunk: 0x5a4034, trunkHi: 0xa86438, grass: 0x78895e, grassHi: 0xa2ad74, dry: 0xb89c58,
    birchLeaf: 0xe3a227, birchLeaf2: 0xb9781a, birchBark: 0xedeae0,
    board: 0x6b4a33, roof: 0x4a5a64, trim: 0xd2cbb8, stone: 0xa9a59a, win: 0xffd58a, wood: 0x8c6c48, door: 0x4a3426,
    ridge: [0x3d5a68, 0x607d8c, 0x8aa0ae, 0xb5c5d0],
    cloud: { lit: 0xffe2c2, mid: 0xe6d0c8, shade: 0xa2b2ca, warm: 0xffc58f, ink: 0x4a5d70 }, cloudOp: 0.6,
    grade: { paper: 0xf1e6d4, grain: 0.05, vig: 0.5, inkK: 1.25 }
  },
  day: {
    ink: 0x1b2a24, clear: 0xdce7ee, fog: 0xdce6ec, fogNear: 110, fogFar: 560,
    light: 0xf3f0e6, shade: 0x7c91b4, lightDir: [-0.2, 0.86, 0.45], glow: 0.5, leafG: 0.5, winRefl: 0.5,
    skyTop: 0x9db5cc, skyMid: 0xbccad6, skyHor: 0xdde4e8, sunCol: 0xf6f0dc, sunK: 0.06, sunDir: [-0.45, 0.4, -0.8], sunDirT: [-0.45, 0.4, -0.8], stars: 0, moonDir: [0, 0.09, -1], moonCol: 0xf4ecd0,
    shadow: [0.3, 0.1, 2.3, 2.1, 0.3, 1.7, 1.2],
    fogLit: 0xf4f8fa, fogMid: 0xd6e1e9, fogShade: 0xaec0cf, fogDeep: 0x8fa4b8, fogInk: 0x5f798c, fogGlow: 0xffffff,
    pine: 0x2e4a38, trunk: 0x5a4034, trunkHi: 0xb06a3a, grass: 0x8a9a5b, grassHi: 0xb4ba72, dry: 0xc2a45a,
    birchLeaf: 0xf0b030, birchLeaf2: 0xc98a18, birchBark: 0xf2efe6,
    board: 0x70503a, roof: 0x4c5c66, trim: 0xdcd5c2, stone: 0xb0ab9f, win: 0xffdc98, wood: 0x94744e, door: 0x4a3426,
    ridge: [0x5f7c88, 0x829ba6, 0xa6b8c2, 0xc6d4da],
    cloud: { lit: 0xffffff, mid: 0xe8f0f4, shade: 0xaec2d4, warm: 0, ink: 0x5a7488 }, cloudOp: 0.95,
    grade: { paper: 0xf4eedc, grain: 0.05, vig: 0.45, inkK: 1.25 }
  },
  night: {
    ink: 0x0b1022, clear: 0x2c3558, fog: 0x4c5880, fogNear: 90, fogFar: 500,
    light: 0xb6c3f0, shade: 0x4a5690, lightDir: [-0.46, 0.62, 0.5], glow: 1.3, leafG: 0, winRefl: 0,
    skyTop: 0x1b2340, skyMid: 0x2a3358, skyHor: 0x3d4873, sunCol: 0x6a78b0, sunK: 0.0, sunDir: [-0.4, 0.1, -0.9], sunDirT: [-0.4, 0.1, -0.9], stars: 1, moonDir: [0.114, 0.13, -1], moonDirT: [0.003, 0.135, -1], moonCol: 0xf4ecd0,
    shadow: [0.3, 0.1, 2.3, 2.1, 0.3, 1.7, 1.2],
    fogLit: 0x93a1c8, fogMid: 0x6d7ba5, fogShade: 0x465383, fogDeep: 0x273362, fogInk: 0x151d3a, fogGlow: 0xe0e7f8,
    pine: 0x254238, trunk: 0x40342e, trunkHi: 0x7a5238, grass: 0x445a5c, grassHi: 0x6c8584, dry: 0x7e7a58,
    birchLeaf: 0xc99a38, birchLeaf2: 0x8c6424, birchBark: 0xd6d8de,
    board: 0x5a4030, roof: 0x44525c, trim: 0xbdb9b0, stone: 0x8e8f96, win: 0xffc96b, wood: 0x6c5440, door: 0x3a2a24,
    ridge: [0x2d3a5c, 0x3b4a72, 0x4b5a86, 0x5d6b96],
    cloud: { lit: 0x7f8db8, mid: 0x56628c, shade: 0x2f3a62, warm: 0, ink: 0x1a2240 }, cloudOp: 0.55,
    grade: { paper: 0xcdd0e0, grain: 0.055, vig: 0.62, inkK: 1.2 }
  }
};

const LOOKOUT_SKY = /* glsl */`
  uniform vec3 uSkyTop, uSkyMid, uSkyHor, uSunCol, uSunDir, uMoonDir, uMoonCol; uniform float uSunK, uStars;
  vec3 skyColor(vec3 d){
    float h = clamp(d.y, 0., 1.);
    vec3 c = mix(uSkyHor, uSkyMid, smoothstep(0., .07, h));
    c = mix(c, uSkyTop, smoothstep(.04, .3, h));
    vec2 q = d.xz / (d.y + .3);
    c *= 1. + (fbm(vec2(q.x * 1.2, q.y * 5. + uTime * .008)) - .5) * .15;
    vec3 sv3 = normalize(uSunDir); vec2 sdd = vec2(d.x / max(-d.z, .2) - sv3.x / max(-sv3.z, .2), (d.y - sv3.y) * 2.8); float sr = dot(sdd, sdd);
    c += uSunCol * uSunK * (exp(-sr * 26.) + .38 * exp(-sr * 5.5));
    if (uStars > 0.) {
      vec2 sp = vec2(atan(d.x, -d.z) * 64., d.y * 64.);
      vec2 id = floor(sp), f = fract(sp) - .5;
      float r = h21(id);
      vec2 o = (vec2(h21(id + 3.1), h21(id + 7.7)) - .5) * .6;
      float dd = length(f - o);
      float tw = .55 + .45 * sin(uTime * (1.1 + r * 2.4) + r * 40.);
      float big = step(.985, r);
      float s = step(.915, r) * (1. - smoothstep(.04, .09 + big * .1, dd)) * tw;
      c = mix(c, vec3(.93, .95, 1.), clamp(s, 0., 1.) * smoothstep(.015, .22, h) * uStars);
      vec3 md = normalize(uMoonDir);
      vec3 rt = normalize(cross(vec3(0., 1., 0.), md)); vec3 up = cross(md, rt);
      vec2 mp = vec2(dot(d, rt), dot(d, up)) / .034;
      float ml = length(mp);
      float disc = 1. - smoothstep(.97, 1., ml);
      vec3 mc = uMoonCol;
      mc *= 1. - .22 * smoothstep(.93, 1.05, length(mp - vec2(.34, -.26)));
      mc *= 1. - .09 * (1. - smoothstep(.1, .22, length(mp - vec2(-.3, .25)))) - .07 * (1. - smoothstep(.08, .17, length(mp - vec2(.05, -.35)))) - .06 * (1. - smoothstep(.1, .2, length(mp - vec2(-.1, -.05))));
      float ring = 1. - smoothstep(.0, .06, abs(ml - .98));
      mc = mix(mc, vec3(.38, .42, .6), ring * .55);
      float halo = (1. - smoothstep(1.8, 2.6, ml)) * .06;
      c += uMoonCol * halo * uStars;
      c = mix(c, mc, disc * uStars);
    }
    return c;
  }`;

/* the sea of fog: three sheets in one draw. Flat bands from drifting noise, thin ink contours along the band edges, a streaked foam
   ring where a sheet meets the knoll (its height is read from a texture of the terrain), and a darker sheet underneath. */
function lookoutFog(ctx, terrTex, terrBox) {
  const { P, low, look } = ctx;
  const W = 760, D = 560, nx = low ? 40 : 76, nz = low ? 26 : 50;
  const pos = [], sheet = [], idx = [];
  [[-1.6, 0], [-0.45, 1], [0.95, 2], [1.5, 3]].forEach(([y, s], k) => {
    const base = pos.length / 3;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { pos.push((i / nx - 0.5) * W + 20, y, -420 + (j / nz) * 560); sheet.push(s); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = base + j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aSheet', new THREE.Float32BufferAttribute(sheet, 1)); g.setIndex(idx);
  const U = {
    ...look, uLit: { value: v3(P.fogLit) }, uMid: { value: v3(P.fogMid) }, uShade: { value: v3(P.fogShade) }, uDeep: { value: v3(P.fogDeep) }, uFInk: { value: v3(P.fogInk) }, uHaze: { value: v3(P.fog) }, uGlow: { value: v3(P.fogGlow) },
    uTerr: { value: terrTex }, uBox: { value: new THREE.Vector4(...terrBox) }
  };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: U, defines: { OCT: low ? 3 : 4 }, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      uniform float uTime; attribute float aSheet; varying vec3 vW; varying float vS;
      void main(){
        vec3 p = position;
        float k = .25 + aSheet * .1;
        p.y += (sin(p.x * .11 + uTime * .22 + aSheet * 2.) * .5 + sin(p.z * .09 - uTime * .17 + p.x * .03) * .5) * k * smoothstep(10., 60., length(p.xz - vec2(4., 0.)));
        vW = (modelMatrix * vec4(p, 1.)).xyz; vS = aSheet;
        gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime; uniform vec3 uLit, uMid, uShade, uDeep, uFInk, uHaze, uGlow; uniform sampler2D uTerr; uniform vec4 uBox;
      varying vec3 vW; varying float vS; ${GLSL}
      float bh(vec2 q){ return vn(q) * .7 + vn(q * 2.1 + 7.1) * .3; }
      void main(){
        float dist = length(vW - cameraPosition), far = smoothstep(60., 340., dist);
        vec2 p = vW.xz;
        vec2 q = vec2(p.x * .042 + uTime * .012 * (1. + vS * .5), p.y * .085 - uTime * .004) + vS * 5.3;
        float n = fbm(q), m = fbm(q * 2.4 + 9.);
        float nn = n + (m - .5) * .12;
        vec2 tuv = (p - uBox.xy) / uBox.zw;
        float th = -6. + texture2D(uTerr, tuv).r * 16.;
        th = mix(-6., th, step(0., tuv.x) * step(tuv.x, 1.) * step(0., tuv.y) * step(tuv.y, 1.));
        float dh = vW.y - th;
        float aa = fwidth(nn) * 1.1;
        vec3 col; float alpha = 1.;
        if (vS < .5) {
          col = uDeep;
        } else if (vS < 1.5) {
          float f = smoothstep(30., 300., dist);
          col = mix(uShade * .97, mix(uMid, uLit, .55), f);
          col *= .95 + .1 * smoothstep(.3, .7, fbm(p * vec2(.018, .03) + 5.));
          float ring = 1. - smoothstep(0., .09 + .06 * sin(uTime * .5 + p.x * .4), abs(dh - .5 - .35 * vn(p * 1.3 + uTime * .06)));
          float rm = step(.4, vn(vec2(p.x * 1.6, p.y * 3.2) + uTime * .05));
          col = mix(col, uGlow, ring * rm * .6 * step(th, vW.y + .6) * (1. - far));
          col *= 1. - .14 * (1. - smoothstep(0., 1.8, dh)) * step(0., dh);
        } else if (vS < 2.5) {
          float n2 = fbm(q * .8 + vec2(3.1, uTime * .012));
          alpha = smoothstep(.5, .62, n2 + (m - .5) * .2) * .55 * smoothstep(.2, 1.2, dh) * (1. - smoothstep(60., 240., dist) * .6);
          col = mix(uLit, uMid, smoothstep(.55, .75, 1. - n2) * .5);
        } else {
          float n3 = fbm(vec2(p.x * .09 + uTime * .03, p.y * .16 - uTime * .012) + 11.);
          float band = smoothstep(.1, .5, dh) * (1. - smoothstep(.9, 1.5, dh));
          alpha = smoothstep(.56, .66, n3) * smoothstep(.4, .6, vn(p * vec2(.05, .11) + 2.)) * band * .6 * (1. - far);
          col = mix(uLit, uGlow, .25);
        }
        col = mix(col, uHaze, far * .92);
        col += (h21(gl_FragCoord.xy) - .5) * .012;
        gl_FragColor = vec4(col, alpha);
      }`
  }));
  m.frustumCulled = false; m.renderOrder = 5;
  return m;
}

/* falling birch leaves and the mast beacon: one Points draw. Positions are written from update(). */
function lookoutPoints(ctx, nLeaf) {
  const { P, look } = ctx, n = nLeaf + 1;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const kind = new Float32Array(n), spin = new Float32Array(n), col = new Float32Array(n * 3), sz = new Float32Array(n), r = rng(55);
  const golds = [P.birchLeaf, tint(P.birchLeaf, 1.12), P.birchLeaf2, tint(P.birchLeaf, 0.85)];
  for (let i = 0; i < nLeaf; i++) { kind[i] = 0; spin[i] = r() * 6.28; sz[i] = 0.34 + r() * 0.22; const c = rgb(golds[i % 4]); col.set(c, i * 3); }
  kind[nLeaf] = 1; sz[nLeaf] = 1.5; col.set(rgb(0xff4a3a), nLeaf * 3);
  g.setAttribute('aKind', new THREE.BufferAttribute(kind, 1)); g.setAttribute('aSpin', new THREE.BufferAttribute(spin, 1));
  g.setAttribute('aCol', new THREE.BufferAttribute(col, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: look.uTime, uPx: look.uPx, uInkCol: look.uInkCol, uBlink: { value: 0 }, uFogCol: look.uFog },
    vertexShader: /* glsl */`
      uniform float uTime, uPx; attribute float aKind, aSpin, aSize; attribute vec3 aCol; varying vec3 vC; varying float vK, vA;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        vC = aCol; vK = aKind; vA = aSpin + uTime * (.9 + aSpin * .12);
        gl_PointSize = max(2., aSize / (uPx * -mv.z));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uInkCol; uniform float uBlink; varying vec3 vC; varying float vK, vA;
      void main(){
        vec2 c = gl_PointCoord - .5;
        if (vK > .5) {
          float d = length(c) * 2.;
          float core = 1. - smoothstep(.28, .4, d), halo = (1. - smoothstep(.45, 1., d)) * .55;
          float a = max(core, halo) * uBlink;
          if (a < .02) discard;
          gl_FragColor = vec4(mix(vec3(1., .78, .72), vC, 1. - core), a);
          return;
        }
        float s = sin(vA), co = cos(vA);
        c = mat2(co, -s, s, co) * c;
        float e = length(c * vec2(1., 2.5) * 2.);
        float body = 1. - step(.98, e);
        if (body < .5) discard;
        float rim = smoothstep(.72, .84, e);
        gl_FragColor = vec4(mix(vC * (1.05 - .25 * (c.y + .5)), uInkCol, rim), 1.);
      }`,
    transparent: true, depthWrite: false
  });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.renderOrder = 7;
  return { pts, mat, pos: g.attributes.position };
}

/* a mounded terrain: x0..x1 by z0..z1 on a grid, y from the height function */
function lookoutGround(hgt, x0, x1, z0, z1, nx, nz) {
  const pos = [], idx = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + (x1 - x0) * i / nx, z = z0 + (z1 - z0) * j / nz; pos.push(x, hgt(x, z), z); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
/* a flat cut-out ridge facing the camera: the top edge follows prof(x), the bottom sits well under the fog */
function lookoutRidge(prof, x0, x1, n, yb) {
  const pos = [], nor = [], idx = [];
  for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; pos.push(x, yb, 0, x, prof(x), 0); nor.push(0, 0, 1, 0, 0, 1); }
  for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  return g;
}
/* a builder view: everything added through it is rotated by yaw about y and moved to (ox, oy, oz) */
function lookoutFrame(K, ox, oy, oz, yaw) {
  const S = Object.create(K), qy = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), c = Math.cos(yaw), s = Math.sin(yaw);
  const at = (x, y, z) => [ox + x * c + z * s, oy + y, oz - x * s + z * c];
  S.at = at;
  S.add = (geo, o = {}) => {
    const p = o.p || [0, 0, 0], r = o.r || [0, 0, 0];
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2])).premultiply(qy);
    const e = new THREE.Euler().setFromQuaternion(q, 'XYZ');
    return K.add(geo, { ...o, p: at(p[0], p[1], p[2]), r: [e.x, e.y, e.z] });
  };
  S.line = (a, b, col, an) => K.line(at(a[0], a[1], a[2]), at(b[0], b[1], b[2]), col, an);
  return S;
}

/* the sea of cloud: many painted cumulus billboards from a 2x2 atlas, one merged draw, laid at the fog surface */
function lookoutPuffs(ctx, hgt, pal) {
  const { P, low, look } = ctx, cw = low ? 256 : 512, ch = cw / 2;
  const cv = canvas(cw * 2, ch * 2), cx = cv.getContext('2d');
  [[41, 2, 0.32, 0.85], [57, 3, 0.36, 0.95], [73, 2, 0.28, 0.8], [89, 3, 0.34, 0.9]].forEach(([sd, rows, r0, wide], i) => {
    cx.drawImage(paintCumulus(cw, ch, sd, pal, { tower: 0.32, rows, r0, wide, ink: 3 }), (i % 2) * cw, ((i / 2) | 0) * ch);
  });
  const tex = new THREE.CanvasTexture(cv); tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  const r = rng(515), q = [];
  const WD = 1.0;
  // rows receding from the camera: wide and tall near the knoll, flat and small far away
  for (let dz = 42, k = 0; dz < 420; dz *= 1.24, k++) {
    const z = 64 - dz, w = Math.max(8, dz * 0.17), ww = Math.min(w, 60), half = 0.42 * dz + 10, step = ww * 0.8;
    for (let x = -4.4 - half; x < -4.4 + half; x += step) { const o = { x: x + (r() - 0.5) * step, y: -0.5 + (r() - 0.5) * 0.4, z: z + (r() - 0.5) * 3, w: ww * (0.85 + r() * 0.4), h: ww * (0.3 - Math.min(0.1, dz / 3000)) * (0.8 + r() * 0.4) }; if (Math.max(hgt(o.x - o.w * 0.4, o.z), hgt(o.x, o.z), hgt(o.x + o.w * 0.4, o.z)) > -0.9) continue; q.push(o); }
  }
  // a ring at the waterline round the knoll, partly hiding its base
  for (let i = 0; i < 26; i++) {
    const th = (i / 26) * Math.PI * 2 + r() * 0.2, x = 4.2 + Math.cos(th) * (17 + r() * 3), z = 1.2 + Math.sin(th) * (13 + r() * 2.5);
    if (hgt(x, z) > 0.4 || z < -4) continue;
    const w = 7 + r() * 5; q.push({ x, y: -0.4, z: z + 1.2, w, h: w * 0.34 });
  }
  q.sort((a, b) => a.z - b.z);
  const n = q.length, pos = new Float32Array(n * 12), uv = new Float32Array(n * 8), ac = new Float32Array(n * 12), as = new Float32Array(n * 8), ap = new Float32Array(n * 4), idx = [];
  q.forEach((o, i) => {
    const cell = (r() * 4) | 0, u0 = (cell % 2) * 0.5, vB = 1 - ((cell >> 1) + 1) * 0.5;
    [[-0.5, 0, 0, 0], [0.5, 0, 1, 0], [-0.5, 1, 0, 1], [0.5, 1, 1, 1]].forEach(([cx2, cy, uu, vv], j) => {
      const k = i * 4 + j;
      pos.set([cx2, cy, 0], k * 3); uv.set([u0 + uu * 0.5, vB + vv * 0.5], k * 2);
      ac.set([o.x, o.y, o.z], k * 3); as.set([o.w, o.h], k * 2); ap[k] = r() * 6.28;
    });
    idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aC', new THREE.BufferAttribute(ac, 3)); g.setAttribute('aS', new THREE.BufferAttribute(as, 2)); g.setAttribute('aPh', new THREE.BufferAttribute(ap, 1)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { uMap: { value: tex }, uTime: look.uTime, uHaze: { value: v3(P.fog) } }, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      uniform float uTime; attribute vec3 aC; attribute vec2 aS; attribute float aPh; varying vec2 vUv; varying vec3 vW;
      void main(){
        vUv = uv; vec3 c = aC; c.x += sin(uTime * .03 + aPh) * (1.2 + aS.x * .05);
        vW = c + vec3(position.x * aS.x, position.y * aS.y, 0.);
        gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap; uniform vec3 uHaze; varying vec2 vUv; varying vec3 vW;
      void main(){
        vec4 t = texture2D(uMap, vUv); float far = smoothstep(90., 380., length(vW - cameraPosition));
        gl_FragColor = vec4(mix(t.rgb, uHaze, far * .8), t.a * (1. - far * .25));
      }`
  }));
  m.frustumCulled = false; m.renderOrder = 6;
  return m;
}

function lookout(ctx) {
  const { P, low, look } = ctx, film = false, PI = Math.PI;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1.6, 0.5, 700);
  const rand = rng(7312), atlas = new Atlas(low ? 1024 : 2048), hex = css;
  const glowK = P.glow > 0 ? 1 : 0;

  /* ----- the knoll: height at (x, z) ----- */
  const sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const dome = (x, z, cx, cz, rx, rz, A) => { const s = ((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2, a = Math.max(0, 1 - s); return A * a * a * (3 - 2 * a); };
  const smax = (a, b, k) => { const h = Math.min(1, Math.max(0, 0.5 + 0.5 * (b - a) / k)); return b * h + a * (1 - h) + k * h * (1 - h); };
  const STU = { x: 0.2, z: -1.6, yaw: -0.46 }, PLAT = 3.6;
  const hgt = (x, z) => {
    let h = dome(x, z, 4.2, 1.2, 16.5, 12.5, 8.9);
    h = smax(h, dome(x, z, -4, -14, 16, 9, 9.3), 2.4);
    h = smax(h, dome(x, z, -16.5, -5, 6.5, 5.5, 5.4), 1.4);
    h = smax(h, dome(x, z, 19, -9, 9, 7.5, 6.6), 1.8);
    h += (Math.sin(x * 0.55 + 1.3) * Math.sin(z * 0.6) + Math.sin(x * 1.3 - z * 0.9) * 0.5) * 0.14 * sst(0, 8, h);
    let y = -5 + h;
    const d = Math.hypot(x - STU.x, z - STU.z);
    return y + (PLAT - y) * sst(8.5, 4.6, d);
  };
  // the terrain texture the fog reads: x -40..40, z -40..32, 128 x 128, height packed into red
  const TB = [-50, -46, 100, 88], TN = 128, tdata = new Uint8Array(TN * TN * 4);
  for (let j = 0; j < TN; j++) for (let i = 0; i < TN; i++) {
    const x = TB[0] + (i + 0.5) / TN * TB[2], z = TB[1] + (j + 0.5) / TN * TB[3], v = Math.max(0, Math.min(255, Math.round((hgt(x, z) + 6) / 16 * 255)));
    const o = (j * TN + i) * 4; tdata[o] = v; tdata[o + 1] = v; tdata[o + 2] = v; tdata[o + 3] = 255;
  }
  const terrTex = new THREE.DataTexture(tdata, TN, TN); terrTex.magFilter = THREE.LinearFilter; terrTex.minFilter = THREE.LinearFilter; terrTex.needsUpdate = true;

  /* ----- paintings on the atlas ----- */
  const A = {};
  const battens = (n) => art(atlas, 512, 128, (x, w, h, r) => {
    x.clearRect(0, 0, w, h);
    const bw = w / n;
    for (let i = 0; i < n; i++) {
      const x0 = i * bw;
      x.fillStyle = 'rgba(12,6,2,.55)'; x.fillRect(x0 - 1.5, 0, 3, h);
      x.fillStyle = 'rgba(255,225,180,.16)'; x.fillRect(x0 + 1.5, 0, 9, h);
      x.fillStyle = 'rgba(10,5,2,.34)'; x.fillRect(x0 + 10.5, 0, 3.5, h);
      for (let k = 0; k < 6; k++) { x.fillStyle = `rgba(${r() < 0.5 ? '10,5,2' : '255,230,190'},${0.05 + r() * 0.08})`; x.fillRect(x0 + 16 + r() * (bw - 26), r() * h, 1.2 + r() * 1.6, 8 + r() * 36); }
    }
  });
  A.bb8 = battens(8); A.bb11 = battens(11);
  A.seam = art(atlas, 128, 256, (x, w, h, r) => {
    x.clearRect(0, 0, w, h);
    const n = 13, sh = h / n;
    for (let i = 0; i < n; i++) {
      const y0 = i * sh;
      x.fillStyle = `rgba(255,255,255,${0.04 + r() * 0.1})`; x.fillRect(0, y0 + 6, w, sh - 12);
      x.fillStyle = 'rgba(8,14,18,.55)'; x.fillRect(0, y0 - 1.5, w, 3);
      x.fillStyle = 'rgba(225,238,245,.34)'; x.fillRect(0, y0 + 1.6, w, 2.4);
      for (let k = 0; k < 3; k++) { x.fillStyle = 'rgba(6,12,16,.08)'; x.fillRect(r() * w, y0 + 5, 6 + r() * 26, sh - 10); }
    }
  });
  A.deck = art(atlas, 256, 128, (x, w, h, r) => {
    x.clearRect(0, 0, w, h);
    for (let j = 0; j < 8; j++) { x.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,235,200'},${0.05 + r() * 0.1})`; x.fillRect(0, j * h / 8, w, h / 8); x.fillStyle = 'rgba(14,8,4,.55)'; x.fillRect(0, j * h / 8, w, 1.6); }
  });
  const endGrain = (c0, c1) => art(atlas, 64, 64, (x, w, h, r) => {
    x.fillStyle = hex(c0); x.fillRect(0, 0, w, h);
    x.strokeStyle = hex(c1); x.lineWidth = 1.5;
    for (let i = 1; i < 6; i++) { x.beginPath(); x.ellipse(32 + (r() - 0.5) * 3, 32 + (r() - 0.5) * 3, i * 5, i * 4.6, 0, 0, TAU); x.stroke(); }
    x.beginPath(); x.moveTo(32, 32); x.lineTo(32 + (r() - 0.5) * 50, 32 + (r() - 0.5) * 50); x.stroke();
  });
  A.endA = endGrain(0xd8b57c, 0x9a6f40); A.endB = endGrain(0xc9a06a, 0x80582e);
  const dust = (d) => d;
  // windows: one flat warm pane with a soft gradient, a mullion grid, two curtains and (studio) one dark silhouette behind the glass
  const paneArt = (w, h, x, cols, rows, sil) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#f0b560'); g.addColorStop(1, '#d58a42'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    const lg = x.createRadialGradient(w * 0.5, h * 0.55, 4, w * 0.5, h * 0.55, w * 0.55); lg.addColorStop(0, 'rgba(255,236,190,.22)'); lg.addColorStop(1, 'rgba(255,240,200,0)'); x.fillStyle = lg; x.fillRect(0, 0, w, h);
    if (sil) sil(x, w, h);
    if (P.winRefl) { const rg = x.createLinearGradient(0, 0, 0, h); rg.addColorStop(0, `rgba(205,225,240,${P.winRefl * 0.55})`); rg.addColorStop(1, 'rgba(205,225,240,0)'); x.fillStyle = rg; x.fillRect(0, 0, w, h); }
    const cw = w * 0.25;
    for (const sd of [0, 1]) {   // curtains: a tapered drape tied back, with one fold line
      x.fillStyle = sd ? '#9a4630' : '#8f4230'; x.beginPath();
      if (!sd) { x.moveTo(0, 0); x.lineTo(cw, 0); x.lineTo(cw * 0.55, h * 0.55); x.lineTo(cw * 0.8, h); x.lineTo(0, h); } else { x.moveTo(w, 0); x.lineTo(w - cw, 0); x.lineTo(w - cw * 0.55, h * 0.55); x.lineTo(w - cw * 0.8, h); x.lineTo(w, h); }
      x.fill(); x.strokeStyle = 'rgba(70,24,16,.45)'; x.lineWidth = 3; x.beginPath(); x.moveTo(sd ? w - cw * 0.45 : cw * 0.45, 0); x.lineTo(sd ? w - cw * 0.4 : cw * 0.4, h * 0.55); x.stroke();
    }
    x.strokeStyle = hex(P.trim); x.lineWidth = 8; x.strokeRect(2, 2, w - 4, h - 4); x.lineWidth = 6; x.beginPath();
    for (let i = 1; i < cols; i++) { x.moveTo(w * i / cols, 0); x.lineTo(w * i / cols, h); }
    for (let i = 1; i < rows; i++) { x.moveTo(0, h * i / rows); x.lineTo(w, h * i / rows); }
    x.stroke();
  };
  const winDesk = art(atlas, 256, 200, (x, w, h) => paneArt(w, h, x, 3, 2, (x, w, h) => {
    x.fillStyle = 'rgba(78,40,24,.78)'; x.fillRect(w * 0.3, h * 0.42, w * 0.2, h * 0.24); x.fillRect(w * 0.385, h * 0.66, w * 0.03, h * 0.08); x.fillRect(w * 0.34, h * 0.74, w * 0.12, h * 0.05);
    x.beginPath(); x.moveTo(w * 0.7, h * 0.78); x.lineTo(w * 0.7, h * 0.5); x.lineTo(w * 0.62, h * 0.4); x.lineWidth = 3; x.strokeStyle = 'rgba(78,40,24,.78)'; x.stroke();
    x.beginPath(); x.moveTo(w * 0.57, h * 0.43); x.lineTo(w * 0.67, h * 0.36); x.lineTo(w * 0.66, h * 0.47); x.fill();
  }));
  const winWarm = (curt) => art(atlas, 128, 160, (x, w, h) => paneArt(w, h, x, 2, 2, null));
  A.winA = winWarm('rgba(150,70,40,.55)'); A.winB = winWarm('rgba(60,90,100,.5)');
  A.desk = winDesk;
  A.door = art(atlas, 96, 176, (x, w, h, r) => {
    x.fillStyle = hex(P.door); x.fillRect(0, 0, w, h);
    for (let i = 1; i < 5; i++) { x.fillStyle = 'rgba(0,0,0,.4)'; x.fillRect(i * w / 5 - 1, 0, 2.2, h); x.fillStyle = 'rgba(255,225,190,.07)'; x.fillRect(i * w / 5 + 2, 0, 8, h); }
    const g = x.createLinearGradient(0, 0, 0, h * 0.34); g.addColorStop(0, '#ffd58a'); g.addColorStop(1, '#e3a057'); x.fillStyle = g; x.fillRect(w * 0.22, h * 0.09, w * 0.56, h * 0.27);
    x.strokeStyle = hex(P.trim); x.lineWidth = 4; x.strokeRect(w * 0.22, h * 0.09, w * 0.56, h * 0.27); x.beginPath(); x.moveTo(w / 2, h * 0.09); x.lineTo(w / 2, h * 0.36); x.stroke();
    x.strokeStyle = 'rgba(0,0,0,.5)'; x.lineWidth = 3; x.strokeRect(1.5, 1.5, w - 3, h - 3);
    x.fillStyle = '#d6b05a'; x.beginPath(); x.arc(w - 14, h * 0.55, 4.5, 0, TAU); x.fill();
  });
  A.crt = art(atlas, 64, 48, (x, w, h) => {
    const g = x.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w * 0.6); g.addColorStop(0, '#9affc2'); g.addColorStop(1, '#3fbf80'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(0,50,25,.7)'; for (let i = 0; i < 4; i++) x.fillRect(6, 6 + i * 9, 14 + (i % 3) * 12, 3);
  });
  A.glowPatch = art(atlas, 128, 64, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    const g = x.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(255,206,130,.75)'); g.addColorStop(0.6, 'rgba(255,200,120,.3)'); g.addColorStop(1, 'rgba(255,200,120,0)');
    x.save(); x.scale(1, h / w * 1.0); x.translate(0, (w - h) / 2 * (w / h)); x.fillStyle = g; x.fillRect(0, -w / 2 * 0, w, w * 2); x.restore();
  });
  const tex = atlas.texture();

  const sky = skyMesh(ctx, {
    glsl: LOOKOUT_SKY,
    uniforms: { uSkyTop: { value: v3(P.skyTop) }, uSkyMid: { value: v3(P.skyMid) }, uSkyHor: { value: v3(P.skyHor) }, uSunCol: { value: v3(P.sunCol) }, uSunDir: { value: new THREE.Vector3(...P.sunDir).normalize() }, uSunK: { value: P.sunK }, uMoonDir: { value: new THREE.Vector3(...P.moonDir).normalize() }, uMoonCol: { value: v3(P.moonCol) }, uStars: { value: P.stars } }
  });
  scene.add(sky);
  const mats = inkMats(ctx, tex);
  const K = new Kit(film, P.ink);
  const trimO = { color: P.trim, ink: 0.55, edge: false };
  const gl = (v) => glowK ? v / P.glow : 0;

  /* ----- the ground: grass dome, flat patches of dry grass and shadow, tufts ----- */
  K.add(lookoutGround(hgt, -52, 56, -44, 40, low ? 54 : 90, low ? 44 : 72), { color: tint(P.grass, 0.72), color2: P.grassHi, mottle: 1, ink: 0.45, edge: false });
  const patch = (x, z, rx, rz, c, yaw = 0, k = 0.1) => K.add(G.sphere, { p: [x, hgt(x, z) + 0.01, z], s: [rx, k, rz], r: [0, yaw, 0], color: c, ink: 0, edge: false, mottle: 0.7 });
  for (let i = 0; i < 44; i++) {
    const a = rand() * TAU, d = Math.sqrt(rand()) * 15, x = 4 + Math.cos(a) * d * 1.2, z = 1 + Math.sin(a) * d * 0.8, y = hgt(x, z);
    if (y < 0.5 || Math.hypot(x - STU.x, z - STU.z) < 5.5 || Math.abs(hgt(x + 1, z) - hgt(x - 1, z)) + Math.abs(hgt(x, z + 1) - hgt(x, z - 1)) > 1.3) continue;
    patch(x, z, 0.7 + rand() * 1.0, 0.5 + rand() * 0.7, i % 3 ? tint(P.dry, 0.8 + rand() * 0.35) : tint(P.grass, 0.82), rand() * PI);
  }
  const shadowC = tint(P.grass, 0.5);
  const sw = lookoutFrame(K, STU.x, PLAT, STU.z, STU.yaw);
  K.add(G.sphere, { p: [...sw.at(P.shadow[0], 0.04, P.shadow[1])], s: [P.shadow[2], 0.12, P.shadow[3]], r: [0, STU.yaw, 0], color: shadowC, ink: 0, edge: false, mottle: 0.3 });
  const tuft = new THREE.ConeGeometry(0.1, 0.62, 4);
  for (let i = 0; i < (low ? 60 : 150); i++) {
    const a = rand() * TAU, d = Math.sqrt(rand()) * 16, x = 4 + Math.cos(a) * d * 1.15, z = 1 + Math.sin(a) * d * 0.85, y = hgt(x, z);
    if (y < 0.7) continue;
    if (Math.hypot(x - STU.x, z - STU.z) < 4.4) continue;
    const c = rand() < 0.35 ? tint(P.dry, 0.9 + rand() * 0.3) : tint(P.grassHi, 0.85 + rand() * 0.3);
    for (let k = 0; k < 3; k++) K.add(tuft, { p: [x + (k - 1) * 0.1, y + 0.2, z + (rand() - 0.5) * 0.12], r: [(rand() - 0.5) * 0.5, 0, (k - 1) * 0.28 + (rand() - 0.5) * 0.2], s: [1, 0.7 + rand() * 0.7, 1], color: c, ink: 0, edge: false });
  }

  /* ----- the studio ----- */
  const S = lookoutFrame(K, STU.x, PLAT, STU.z, STU.yaw);
  const W = 3.9, D = 5.4, F = 0.55, H1 = 2.35, H2 = 2.15, BELT = 0.2, yB = F + H1, yE = F + H1 + BELT + H2, R = 2.9, hw = W / 2, hd = D / 2;
  const boardC = P.board, boardLo = tint(P.board, 0.88);
  S.box(W + 0.55, 1.1, D + 0.55, [0, F / 2 - 0.2, 0], { color: P.stone, color2: tint(P.stone, 1.1), boards: 1, mottle: 1, ink: 0.8 });
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) S.box(0.5, 0.35, 0.5, [x * (hw + 0.1), F - 0.1, z * (hd + 0.1)], { color: tint(P.stone, 0.92), boards: 1, mottle: 1, ink: 0.6, edge: false });
  S.box(W, H1, D, [0, F + H1 / 2, 0], { color: boardLo, color2: boardC, mottle: 0.9, ink: 0.85 });
  S.box(W + 0.22, BELT, D + 0.22, [0, yB + BELT / 2, 0], { ...trimO, ink: 0.7 });
  S.box(W, H2, D, [0, yB + BELT + H2 / 2, 0], { color: boardLo, color2: boardC, mottle: 0.9, ink: 0.85 });
  const plane = (p, ry, w, h, tx, o = {}) => S.add(G.plane, { p, s: [w, h, 1], r: [0, ry, 0], tex: tx, ink: 0, edge: false, mottle: 0, ...o });
  const wallTex = (p, ry, w, h, tx) => S.add(G.plane, { p, s: [w, h, 1], r: [0, ry, 0], tex: tx, color: boardC, ink: 0, edge: false, mottle: 0.8 });
  wallTex([0, F + H1 / 2, hd + 0.02], 0, W, H1, A.bb8); wallTex([0, yB + BELT + H2 / 2, hd + 0.02], 0, W, H2, A.bb8);
  wallTex([hw + 0.02, F + H1 / 2, 0], PI / 2, D, H1, A.bb11); wallTex([hw + 0.02, yB + BELT + H2 / 2, 0], PI / 2, D, H2, A.bb11);
  wallTex([-hw - 0.02, F + H1 / 2, 0], -PI / 2, D, H1, A.bb11); wallTex([-hw - 0.02, yB + BELT + H2 / 2, 0], -PI / 2, D, H2, A.bb11);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) S.box(0.2, yE - F, 0.2, [x * (hw + 0.02), (F + yE) / 2, z * (hd + 0.02)], { ...trimO, ink: 0.6 });
  { // battens stand proud of the boards, in step with the painted grooves
    const bo = { color: boardC, color2: tint(boardC, 1.18), mottle: 0.7, ink: 0.3, edge: false }, bk = low ? 2 : 1;
    const bands = [[F + 0.05, yB - 0.05], [yB + BELT + 0.05, yE - 0.05]];
    for (const [y0, y1] of bands) {
      for (let i = 0; i < 8; i += bk) S.box(0.07, y1 - y0, 0.05, [-hw + i * W / 8 + 0.0457 + 0.12, (y0 + y1) / 2, hd + 0.05], bo);
      for (let i = 0; i < 11; i += bk) {
        const o = i * D / 11 + 0.046;
        S.box(0.05, y1 - y0, 0.07, [hw + 0.05, (y0 + y1) / 2, hd - o - 0.04], bo);
        S.box(0.05, y1 - y0, 0.07, [-hw - 0.05, (y0 + y1) / 2, -hd + o + 0.04], bo);
      }
    }
  }
  // gable end: board-and-batten above the eaves, under the steep zinc roof
  const gable = G.prism.clone(); { const pp = gable.attributes.position, uv = gable.attributes.uv; for (let i = 0; i < pp.count; i++) uv.setXY(i, pp.getX(i) + 0.5, pp.getY(i)); }
  S.add(gable, { p: [0, yE, 0], s: [W, R, D], color: boardC, color2: boardLo, tex: A.bb8, mottle: 0.8, ink: 0.85 });
  const ov = 0.75, ang = Math.atan2(R, hw), slope = Math.hypot(hw, R);
  for (const sg of [-1, 1]) {
    const sc = (slope + ov - 0.25) / 2, len = slope + ov + 0.25, dx = sg * Math.cos(ang), dy = -Math.sin(ang);
    const c = [dx * sc + sg * Math.sin(ang) * 0.1, yE + R + dy * sc + Math.cos(ang) * 0.1, 0];
    S.add(G.box, { p: c, s: [len, 0.16, D + 1.1], r: [0, 0, -sg * ang], color: P.roof, color2: tint(P.roof, 1.18), tex: A.seam, ink: 0.9, mottle: 0.5 });
    for (const gz of [-1, 1]) S.add(G.box, { p: [c[0] + sg * Math.sin(ang) * 0.13, c[1] + Math.cos(ang) * 0.13, gz * (D / 2 + 0.55)], s: [len, 0.2, 0.1], r: [0, 0, -sg * ang], color: P.trim, ink: 0.5, edge: false });
    const n0 = sg * Math.sin(ang), n1 = Math.cos(ang), E0 = c[0] + dx * len / 2, E1 = c[1] + dy * len / 2;
    // standing seams, exposed rafter tails, a gutter and a notched bargeboard
    const rz = low ? 0.8 : 0.5;
    for (let z = -(D + 1.1) / 2 + 0.28; z < (D + 1.1) / 2 - 0.1; z += rz) S.add(G.box, { p: [c[0] + n0 * 0.115, c[1] + n1 * 0.115, z], s: [len, 0.05, 0.045], r: [0, 0, -sg * ang], color: tint(P.roof, 1.3), ink: 0.2, edge: false });
    for (let z = -D / 2 + 0.2; z < D / 2; z += 0.55) S.add(G.box, { p: [E0 - dx * 0.3 - n0 * 0.14, E1 - dy * 0.3 - n1 * 0.14, z], s: [0.62, 0.09, 0.09], r: [0, 0, -sg * ang], color: tint(P.wood, 0.78), ink: 0.5, edge: false });
    S.add(G.box, { p: [E0 + sg * 0.03, E1 - 0.05, 0], s: [0.11, 0.12, D + 1.1], color: tint(P.roof, 0.72), ink: 0.5, edge: false });
    if (sg === 1) {
      S.cyl(0.04, 0.04, E1 - 0.05, [E0 + 0.02, (E1 + 0.05) / 2, 0.65], { color: tint(P.roof, 0.75), ink: 0.4, edge: false }, 6);
      S.cyl(0.33, 0.29, 0.72, [E0 + 0.02, 0.36, 0.65], { color: tint(P.wood, 0.72), ink: 0.7, edge: false, mottle: 0.8 }, 10);
      for (const hy of [0.16, 0.56]) S.cyl(0.345, 0.345, 0.045, [E0 + 0.02, hy, 0.65], { color: 0x2a3034, ink: 0.3, edge: false }, 10);
    }
    for (let u = -len / 2 + 0.3; u < len / 2 - 0.2; u += 0.36) S.add(G.box, { p: [c[0] + dx * u + n0 * 0.13 - n0 * 0.15, c[1] + dy * u + n1 * 0.13 - n1 * 0.15, D / 2 + 0.55], s: [0.15, 0.14, 0.1], r: [0, 0, -sg * ang], color: P.trim, ink: 0.4, edge: false });
  }
  S.cyl(0.035, 0.05, 0.5, [0, yE + R + 0.3, D / 2 + 0.55], { color: P.trim, ink: 0.4, edge: false }, 5);
  S.sphere(0.075, [0, yE + R + 0.6, D / 2 + 0.55], { color: P.trim, ink: 0.4, edge: false });
  S.box(0.3, 0.18, D + 1.2, [0, yE + R + 0.1, 0], { color: tint(P.roof, 0.78), ink: 0.8, edge: false });
  // a vent and the small round window in the gable
  S.cyl(0.32, 0.32, 0.06, [0, yE + 1.0, hd + 0.04], { color: tint(P.board, 0.5), ink: 0.5, edge: false, r: [PI / 2, 0, 0] });
  S.cyl(0.26, 0.26, 0.05, [0, yE + 1.0, hd + 0.08], { color: P.win, glow: gl(0.8), ink: 0, edge: false, r: [PI / 2, 0, 0] }, 12);
  // stone chimney with a clay pot, rising through the right slope
  const chx = 0.62, chz = -1.5, chBase = yE + R * 0.6, chTop = yE + R + 1.55;
  S.box(0.95, chTop - chBase, 0.95, [chx, (chTop + chBase) / 2, chz], { color: tint(P.stone, 0.9), color2: P.stone, boards: 1, mottle: 1, ink: 0.9 });
  S.box(1.2, 0.2, 1.2, [chx, chTop + 0.1, chz], { color: tint(P.stone, 0.75), ink: 0.8, edge: false });
  for (let y = chBase + 0.35; y < chTop - 0.1; y += 0.36) S.box(1.0, 0.04, 1.0, [chx, y, chz], { color: tint(P.stone, 0.62), ink: 0.2, edge: false });
  S.box(1.1, 0.07, 1.1, [chx, chBase + 0.05, chz], { color: tint(P.roof, 1.2), ink: 0.4, edge: false });
  S.cyl(0.3, 0.27, 0.5, [chx, chTop + 0.45, chz], { color: 0x9a5a3a, ink: 0.7, edge: false }, 8);
  // dormer on the right slope with a lit window
  const dzr = 0.6, dxF = 1.5, dyF = yE + R * (1 - dxF / hw) + 0.2;
  S.box(1.5, 1.2, 1.7, [dxF - 0.55, dyF + 0.55, dzr], { color: boardLo, color2: boardC, ink: 0.85, mottle: 0.8 });
  S.add(G.plane, { p: [dxF + 0.22, dyF + 0.55, dzr], s: [1.5, 1.15, 1], r: [0, PI / 2, 0], tex: A.bb8, color: boardC, ink: 0, edge: false, mottle: 0.7 });
  S.add(G.plane, { p: [dxF + 0.42, dyF + 0.5, dzr], s: [0.78, 0.8, 1], r: [0, PI / 2, 0], tex: A.winA, ink: 0, edge: false, mottle: 0, glow: gl(0.9) });
  S.box(0.12, 1.0, 1.1, [dxF + 0.3, dyF + 0.5, dzr], { ...trimO, ink: 0.4 });
  const dRise = 0.8, dAng = Math.atan2(dRise, 0.85);
  S.add(G.prism, { p: [dxF - 0.5, dyF + 1.15, dzr], s: [1.7, dRise, 1.7], r: [0, PI / 2, 0], color: boardC, ink: 0.8 });
  for (const sg of [-1, 1]) S.add(G.box, { p: [dxF - 0.4, dyF + 1.15 + dRise / 2 + 0.1, dzr + sg * 0.46], s: [1.85, 0.1, 1.15], r: [sg * dAng, 0, 0], color: P.roof, tex: A.seam, ink: 0.7, edge: false });
  // windows: front door, ground and upstairs, with frames and sills
  const frame = (x, y, z, ry, w, h, tx, glow) => {
    const o = (dx, dy, dz) => offBy([x, y, z], [0, ry, 0], [dx, dy, dz]);
    S.add(G.box, { p: o(0, 0, 0.04), s: [w + 0.3, h + 0.3, 0.1], r: [0, ry, 0], ...trimO });
    S.add(G.plane, { p: o(0, 0, 0.14), s: [w, h, 1], r: [0, ry, 0], tex: tx, ink: 0, edge: false, mottle: 0, glow });
    S.add(G.box, { p: o(0, -(h / 2 + 0.2), 0.14), s: [w + 0.5, 0.1, 0.34], r: [0, ry, 0], ...trimO });
  };
  frame(0, yB + BELT + 1.08, hd, 0, 1.7, 1.3, A.desk, gl(0.5));
  frame(1.0, F + 1.45, hd, 0, 0.95, 1.2, A.winA, gl(0.6));
  S.box(1.2, 2.3, 0.12, [-0.85, F + 1.15, hd + 0.04], { ...trimO, ink: 0.6 });
  S.add(G.plane, { p: [-0.85, F + 1.12, hd + 0.15], s: [1.0, 2.05, 1], tex: A.door, ink: 0, edge: false, mottle: 0, glow: gl(0.5) });
  frame(hw, F + 1.45, 1.55, PI / 2, 0.9, 1.15, A.winA, gl(0.6));
  frame(hw, yB + BELT + 1.0, 1.55, PI / 2, 0.8, 1.0, A.winB, gl(0.8));
  frame(hw, F + 1.45, -0.3, PI / 2, 0.9, 1.15, A.winB, gl(0.4));
  // a pair of open shutters on the ground-floor window, and flower boxes under the studio window
  for (const sx of [-1, 1]) {
    S.box(0.34, 1.34, 0.06, [1.0 + sx * 0.83, F + 1.45, hd + 0.07], { color: P.door, color2: tint(P.door, 1.25), ink: 0.5, edge: false });
    for (let k = 0; k < 5; k++) S.box(0.3, 0.035, 0.05, [1.0 + sx * 0.83, F + 0.95 + k * 0.22, hd + 0.115], { color: tint(P.door, 0.62), ink: 0.1, edge: false });
  }
  { const fy = yB + BELT + 1.08 - 0.98, fz = hd + 0.3;
    S.box(1.7, 0.2, 0.3, [0, fy, fz], { color: P.wood, color2: tint(P.wood, 1.12), ink: 0.6, edge: false });
    for (let i = 0; i < (low ? 7 : 12); i++) { const x = -0.75 + i * (1.5 / (low ? 6 : 11)); S.sphere(0.1, [x, fy + 0.15 + (i % 3) * 0.03, fz + ((i * 7) % 3 - 1) * 0.06], { color: i % 3 === 0 ? 0xf08a2a : 0xd63a28, ink: 0.2, edge: false });
      S.sphere(0.08, [x + 0.07, fy + 0.12, fz + 0.1], { color: tint(P.grass, 0.9), ink: 0.2, edge: false }); }
  }
  // the CRT glow: its own small pane over the window art so it can pulse alone
  // porch: deck, posts, shed roof of zinc, rails, two steps, a bench, a lantern, a pot of gold leaves
  const PD = 2.05, py = F + 0.04;
  S.box(W + 0.15, 0.16, PD, [0, F - 0.04, hd + PD / 2], { color: P.wood, color2: tint(P.wood, 1.1), ink: 0.8, edge: false });
  S.add(G.plane, { p: [0, F + 0.05, hd + PD / 2], s: [W + 0.1, PD - 0.05, 1], r: [-PI / 2, 0, 0], tex: A.deck, color: P.wood, ink: 0, edge: false, mottle: 0.6 });
  S.box(W + 0.15, 0.5, 0.15, [0, F - 0.3, hd + PD - 0.05], { color: tint(P.wood, 0.7), ink: 0.5, edge: false });
  const pTop = F + 2.55;
  for (const x of [-hw + 0.1, hw - 0.1]) S.box(0.17, pTop - F, 0.17, [x, (pTop + F) / 2, hd + PD - 0.1], { ...trimO, color: P.trim, ink: 0.7 });
  S.box(W + 0.3, 0.2, 0.22, [0, pTop + 0.02, hd + PD - 0.1], { color: tint(P.wood, 0.85), ink: 0.7, edge: false });
  for (const x of [-hw + 0.1, hw - 0.1]) {
    for (const yy of [F + 0.55, F + 1.5]) S.sphere(0.13, [x, yy, hd + PD - 0.1], { color: P.trim, ink: 0.5, edge: false });
    S.cyl(0.1, 0.1, 0.08, [x, F + 1.0, hd + PD - 0.1], { color: P.trim, ink: 0.4, edge: false }, 8);
    for (const sx of [-1, 1]) S.add(G.box, { p: [x + sx * 0.2, pTop - 0.18, hd + PD - 0.1], s: [0.3, 0.07, 0.07], r: [0, 0, sx * 0.7], color: P.trim, ink: 0.4, edge: false });
  }
  S.box(0.85, 0.035, 0.5, [-0.85, py + 0.02, hd + 0.5], { color: 0x8a3a2a, color2: 0xb0623a, mottle: 1, ink: 0.2, edge: false });
  const rr = Math.atan2(0.35, PD + 0.4);
  S.add(G.box, { p: [0, pTop + 0.34, hd + (PD + 0.4) / 2 - 0.15], s: [W + 0.5, 0.12, Math.hypot(PD + 0.4, 0.35)], r: [rr, 0, 0], color: P.roof, color2: tint(P.roof, 1.18), tex: A.seam, ink: 0.85, mottle: 0.5 });
  S.box(W + 0.5, 0.16, 0.1, [0, pTop + 0.05, hd + PD + 0.2], { color: P.trim, ink: 0.4, edge: false });
  const rail = (x0, z0, x1, z1, gap) => {
    const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.34), a = Math.atan2(x1 - x0, z1 - z0), len = Math.hypot(x1 - x0, z1 - z0);
    for (let i = 0; i <= n; i++) { const t = i / n; if (gap && t > gap[0] && t < gap[1]) continue; S.box(0.05, 0.85, 0.05, [x0 + (x1 - x0) * t, py + 0.45, z0 + (z1 - z0) * t], { color: P.trim, ink: 0.15, edge: false }); }
    S.add(G.box, { p: [(x0 + x1) / 2, py + 0.9, (z0 + z1) / 2], s: [0.09, 0.07, len], r: [0, a, 0], color: P.trim, ink: 0.35, edge: false });
  };
  rail(hw - 0.1, hd + 0.05, hw - 0.1, hd + PD - 0.1); rail(-hw + 0.1, hd + 0.05, -hw + 0.1, hd + PD - 0.1, [0.2, 0.8]);
  rail(-hw + 0.1, hd + PD - 0.1, hw - 0.1, hd + PD - 0.1, [0.14, 0.5]);
  S.box(1.3, 0.2, 0.55, [-0.85, F - 0.2, hd + PD + 0.28], { color: tint(P.stone, 0.95), boards: 1, ink: 0.7, edge: false }); S.box(1.5, 0.2, 0.55, [-0.85, F - 0.42, hd + PD + 0.8], { color: P.stone, boards: 1, ink: 0.7, edge: false });
  S.box(1.35, 0.09, 0.42, [1.0, py + 0.5, hd + 0.4], { color: P.wood, ink: 0.6, edge: false });
  for (const dx of [-0.58, 0.58]) S.box(0.08, 0.5, 0.36, [1.0 + dx, py + 0.25, hd + 0.4], { color: tint(P.wood, 0.7), ink: 0.3, edge: false });
  S.box(1.35, 0.5, 0.07, [1.0, py + 0.8, hd + 0.17], { color: P.wood, ink: 0.5, edge: false });
  S.add(rbox(0.5, 0.2, 0.3, 0.06), { p: [0.7, py + 0.64, hd + 0.4], color: 0xa8503a, ink: 0.4, edge: false });
  S.cyl(0.075, 0.065, 0.16, [1.34, py + 0.63, hd + 0.4], { color: 0xe8e2d0, ink: 0.4, edge: false }, 7);
  S.cyl(0.22, 0.17, 0.42, [hw - 0.45, py + 0.22, hd + PD - 0.5], { color: 0x8a4a34, ink: 0.7, edge: false }, 8);
  for (let i = 0; i < 6; i++) K.add(G.sphere, { p: S.at(hw - 0.45 + Math.cos(i * 1.1) * 0.22, py + 0.62 + (i % 3) * 0.16, hd + PD - 0.5 + Math.sin(i * 1.1) * 0.2), s: [0.2, 0.17, 0.2], color: i % 2 ? P.birchLeaf : P.birchLeaf2, ink: 0.3, edge: false, mottle: 1 });
  // lantern by the door
  const lx = -1.7, ly = F + 1.75;
  S.box(0.09, 0.09, 0.3, [lx, ly + 0.34, hd + 0.15], { color: 0x17201b, ink: 0.3, edge: false });
  S.box(0.24, 0.36, 0.24, [lx, ly, hd + 0.3], { color: 0xffe0a0, glow: gl(1.5), flick: 1, ink: 0.6, edge: false });
  S.box(0.3, 0.05, 0.3, [lx, ly + 0.2, hd + 0.3], { color: 0x17201b, ink: 0.3, edge: false }); S.box(0.3, 0.05, 0.3, [lx, ly - 0.2, hd + 0.3], { color: 0x17201b, ink: 0.3, edge: false });
  if (glowK) { plane([lx - 0.2, py + 0.02, hd + 0.9], 0, 2.4, 1.6, A.glowPatch, { r: [-PI / 2, 0, 0], glow: 0.5 }); plane([1.0, py + 0.02, hd + 1.1], 0, 2.2, 1.4, A.glowPatch, { r: [-PI / 2, 0, 0], glow: 0.5 }); }
  // firewood under the eave on the right wall: logs end-on with pale rings
  const logC = [0x6b4a33, 0x5a3e2c, 0x7a5638, 0x654632];
  for (let row = 0; row < 3; row++) for (let i = 0; i < 7 - (row === 2 ? 1 : 0); i++) {
    const z = -2.55 + i * 0.35 + (row % 2) * 0.17, y = F + 0.2 + row * 0.33, c = logC[(i + row * 2) % 4];
    S.add(cylGeo(0.17, 0.17, 0.95, 7), { p: [hw + 0.52, y, z], r: [0, 0, PI / 2], color: c, ink: 0.55, edge: false, mottle: 0.8 });
    S.add(cylGeo(0.155, 0.155, 0.03, 8), { p: [hw + 1.0, y, z], r: [0, 0, PI / 2], tex: (i + row) % 2 ? A.endA : A.endB, ink: 0, edge: false, mottle: 0 });
  }
  S.box(0.08, 1.15, 0.08, [hw + 1.05, F + 0.55, -2.8], { color: tint(P.wood, 0.8), ink: 0.3, edge: false }); S.box(0.08, 1.15, 0.08, [hw + 1.05, F + 0.55, -0.1], { color: tint(P.wood, 0.8), ink: 0.3, edge: false });
  // chopping block with the axe stuck in it, kindling, and rocks at the foot of the walls
  S.cyl(0.26, 0.28, 0.42, [-2.75, 0.2, hd + 0.5], { color: tint(P.wood, 0.85), color2: tint(P.wood, 1.2), ink: 0.7, edge: false, mottle: 0.8 }, 9);
  S.cyl(0.24, 0.24, 0.03, [-2.75, 0.42, hd + 0.5], { tex: A.endA, ink: 0, edge: false, mottle: 0 }, 9);
  S.add(G.box, { p: [-2.7, 0.78, hd + 0.5], s: [0.05, 0.75, 0.05], r: [0, 0, -0.35], color: P.wood, ink: 0.3, edge: false });
  S.add(G.box, { p: [-2.95, 1.09, hd + 0.5], s: [0.22, 0.17, 0.04], r: [0, 0, -0.35], color: 0x7a8288, ink: 0.4, edge: false });
  for (let i = 0; i < 4; i++) S.add(G.box, { p: [-3.15 + i * 0.12, 0.05, hd + 0.9 - i * 0.05], s: [0.4, 0.09, 0.09], r: [0, 0.4 + i * 0.5, 0], color: logC[i % 4], ink: 0.3, edge: false });
  for (const [x, z, r0] of [[-hw - 0.3, hd - 0.3, 0.3], [-hw - 0.75, 0.4, 0.22], [hw + 0.45, hd + 0.3, 0.26], [hw + 0.9, 2.0, 0.2]]) S.add(new THREE.IcosahedronGeometry(1, 0), { p: [x, 0.05 + r0 * 0.3, z], s: [r0 * 1.2, r0 * 0.7, r0], r: [0.2, x * 3, 0], color: tint(P.stone, 0.8 + (x % 0.3)), color2: tint(P.stone, 1.1), mottle: 1, ink: 0.7, edge: false });
  // antenna mast at the front end of the ridge: pole, a small dish, a three-element yagi, guy wires
  const mx = 0, mz = hd - 0.25, my = yE + R + 0.2;
  S.cyl(0.04, 0.05, 2.7, [mx, my + 1.35, mz], { color: tint(P.trim, 0.85), ink: 0.5, edge: false }, 5);
  S.add(new THREE.SphereGeometry(1, 14, 5, 0, TAU, 0, PI / 2), { p: [mx - 0.02, my + 1.65, mz + 0.12], s: [0.34, 0.12, 0.34], r: [PI / 2 + 0.25, 0.3, 0], color: 0xdad6c8, color2: 0xf2efe4, ink: 0.7, edge: false });
  S.cyl(0.02, 0.02, 0.28, [mx - 0.02, my + 1.65, mz + 0.34], { color: 0x17201b, ink: 0.3, edge: false, r: [PI / 2, 0, 0] }, 4);
  S.cyl(0.025, 0.025, 1.2, [mx, my + 2.35, mz], { color: tint(P.trim, 0.85), ink: 0.4, edge: false, r: [0, 0, PI / 2] }, 4);
  for (const [dx, h] of [[-0.45, 0.62], [0, 0.78], [0.45, 0.56]]) S.cyl(0.015, 0.015, h, [mx + dx, my + 2.35, mz], { color: tint(P.trim, 0.85), ink: 0.25, edge: false, r: [PI / 2, 0, 0] }, 4);
  S.line([mx, my + 2.2, mz], [-hw - 0.3, yE - 0.1, hd + 0.3], P.ink); S.line([mx, my + 2.2, mz], [hw + 0.3, yE - 0.1, hd + 0.3], P.ink);

  /* ----- the dry-stone wall across the slope, a wooden gate, the stepping-stone path ----- */
  const contour = (x, yc) => { let z = 0; while (z < 30 && hgt(x, z) > yc) z += 0.1; return z; };
  const wallPts = [];
  for (let x = -9.5; x <= 24.01; x += 0.25) wallPts.push([x, contour(x, 2.3 + Math.sin(x * 0.7) * 0.12) + Math.sin(x * 0.42 + 1.1) * 0.12]);
  const gateX = -3.3, gz0 = contour(gateX, 2.3 + Math.sin(gateX * 0.7) * 0.12) + Math.sin(gateX * 0.42 + 1.1) * 0.12;
  const stoneC = (k) => tint(P.stone, 0.84 + rand() * 0.3 * k);
  const wallStone = (x, z, y0, w, h, d, yaw) => K.add(G.box, { p: [x, y0 + h / 2, z], s: [w, h, d], r: [0, yaw, 0], color: stoneC(1), color2: tint(P.stone, 1.1), mottle: 0.8, ink: 0.5, edge: false });
  // arc-length samples along the curve, then a run of stones laid end to end with a hairline gap
  const arc = [0]; for (let i = 1; i < wallPts.length; i++) arc.push(arc[i - 1] + Math.hypot(wallPts[i][0] - wallPts[i - 1][0], wallPts[i][1] - wallPts[i - 1][1]));
  const along = (u) => { let i = 1; while (i < arc.length - 1 && arc[i] < u) i++; const f = (u - arc[i - 1]) / (arc[i] - arc[i - 1] || 1), A = wallPts[i - 1], B = wallPts[i]; return [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, -Math.atan2(B[1] - A[1], B[0] - A[0])]; };
  const lowerTops = [];
  for (let row = 0; row < 2; row++) {
    const wr = rng(4100 + row * 31);
    let u = row ? 0.7 : 0.05;
    while (u < arc[arc.length - 1] - 1.4) {
      const len = (row ? 1.6 : 1.4) + wr() * 0.5, hgtS = row ? 0.44 : 0.56;
      const [cx, cz, yaw] = along(u + len / 2);
      u += len + 0.06;
      if (Math.abs(cx - gateX) < 1.9) continue;
      const dx = Math.cos(yaw) * len / 2, dz = -Math.sin(yaw) * len / 2, dn = 0.36, nx = Math.sin(yaw) * dn, nz = Math.cos(yaw) * dn;
      let gnd = 1e9; for (const [ax, az] of [[dx + nx, dz + nz], [dx - nx, dz - nz], [-dx + nx, -dz + nz], [-dx - nx, -dz - nz], [0, 0]]) gnd = Math.min(gnd, hgt(cx + ax, cz + az));
      if (gnd < 0.05) continue;
      if (row === 0) { wallStone(cx, cz, gnd - 0.06, len, hgtS, dn * 2, yaw); lowerTops.push([cx, cz, gnd - 0.06 + hgtS]); }
      else {
        let top = -1e9; for (const [lx2, lz2, ty] of lowerTops) if (Math.hypot(lx2 - cx, lz2 - cz) < 1.6) top = Math.max(top, ty);
        if (top < -1e8) continue;
        wallStone(cx, cz, top, len, hgtS, dn * 2 - 0.1, yaw);
      }
    }
  }
  const gy = hgt(gateX, gz0), gw = 1.15;
  for (const s of [-1, 1]) {
    const x = gateX + s * gw, z = gz0 + Math.sin((gateX + s * gw) * 0.42 + 1.1) * 0.0;
    for (let k = 0; k < 3; k++) wallStone(x, z, hgt(x, z) - 0.1 + k * 0.44, 0.62, 0.44, 0.62, 0);
    wallStone(x, z, hgt(x, z) + 1.22, 0.78, 0.14, 0.78, 0);
  }
  { // the gate leaf, swung a little open around its left hinge
    const hx = gateX - gw + 0.34, hz = gz0, op = 0.5, gwid = 1.7, gh = 0.95, y0 = gy + 0.1, c = P.wood;
    const pt = (u, y) => [hx + Math.cos(op) * u, y0 + y, hz + Math.sin(op) * u];
    const bar = (y) => K.add(G.box, { p: pt(gwid / 2, y), s: [gwid, 0.09, 0.06], r: [0, -op, 0], color: c, ink: 0.4, edge: false, mottle: 0.8 });
    [0.1, 0.35, 0.6, 0.85].forEach(bar);
    for (const u of [0.04, gwid - 0.04]) K.add(G.box, { p: pt(u, gh / 2 + 0.05), s: [0.09, gh + 0.1, 0.07], r: [0, -op, 0], color: tint(c, 0.85), ink: 0.4, edge: false });
    const dl = Math.hypot(gwid, 0.75), da = Math.atan2(0.75, gwid);
    K.add(G.box, { p: pt(gwid / 2, 0.47), s: [dl, 0.07, 0.05], r: [da * Math.sin(op) * 0, -op, da], color: tint(c, 0.9), ink: 0.3, edge: false });
  }
  // the path: flagstones from the porch steps, through the gate, down into the fog
  const stepW = S.at(-0.85, 0, hd + PD + 1.4), pathCtrl = [[stepW[0], stepW[2]], [(stepW[0] + gateX) / 2 - 0.3, (stepW[2] + gz0) / 2 + 0.2], [gateX, gz0], [gateX - 1.9, gz0 + 2.0], [gateX - 3.6, gz0 + 3.8], [gateX - 6.0, gz0 + 5.4]];
  const flag = cylGeo(0.5, 0.46, 0.13, 7);
  let acc = 0;
  for (let i = 0; i < pathCtrl.length - 1; i++) {
    const [ax, az] = pathCtrl[i], [bx, bz] = pathCtrl[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 0.95));
    for (let k = 0; k < n; k++) {
      const t = k / n, x = ax + (bx - ax) * t + (rand() - 0.5) * 0.16, z = az + (bz - az) * t + (rand() - 0.5) * 0.16, y = hgt(x, z);
      if (y < -0.15) continue;
      if (Math.abs(x - gateX) < 0.5 && Math.abs(z - gz0) < 0.9) continue;
      const sc = 0.8 + rand() * 0.5;
      K.add(flag, { p: [x, y + 0.03, z], s: [sc, 1, sc * (0.7 + rand() * 0.25)], r: [0, rand() * PI, 0], color: tint(P.stone, 0.98 + rand() * 0.24), color2: tint(P.stone, 1.2), mottle: 1, ink: 0.7, edge: false });
      acc++;
    }
  }
  // boulders where the knoll sinks into the fog
  const rock = new THREE.IcosahedronGeometry(1, 1);
  const boulders = [[-6.8, 5.3, 0.9], [-7.8, 2.2, 1.1], [-5.6, 7.2, 0.6], [4.8, 10.0, 0.9], [8.6, 9.5, 1.2], [12.4, 8.2, 0.8], [-2.4, 9.8, 0.7], [-8.8, -1.2, 1.0], [16.5, 6.0, 1.0], [1.5, 10.6, 0.6]];
  for (const [bx, bz, br] of boulders) {
    const y = hgt(bx, bz);
    if (y < -1.6 || y > 1.8) continue;
    K.add(rock, { p: [bx, y + br * 0.1, bz], s: [br * 1.15, br * 0.72, br * 0.95], r: [rand() * 0.3, rand() * PI, rand() * 0.3], color: tint(P.stone, 0.72 + rand() * 0.2), color2: tint(P.stone, 1.05), mottle: 1, ink: 0.8, edge: false });
    K.add(rock, { p: [bx + br * 0.9, y - br * 0.1, bz + br * 0.25], s: [br * 0.62, br * 0.4, br * 0.5], r: [0, rand() * PI, 0], color: tint(P.stone, 0.8 + rand() * 0.2), mottle: 1, ink: 0.7, edge: false });
  }

  /* ----- pines: tall bare trunks, flat irregular pads of needles, a few conical firs lower on the slope ----- */
  const padG = new THREE.IcosahedronGeometry(1, 1), clG = new THREE.IcosahedronGeometry(1, 0), tuftG = new THREE.ConeGeometry(0.16, 1, 4);
  const scots = (x, z, h, seed) => {
    const r = rng(seed), y0 = hgt(x, z) - 0.2, lean = (r() - 0.5) * 0.7, side = r() * TAU;
    const trunkPt = (t) => [x + lean * t * h * 0.12 + Math.sin(t * 3 + seed) * 0.12 * t, y0 + t * h, z + Math.cos(t * 2.3 + seed) * 0.1 * t];
    const ts = [0, 0.18, 0.38, 0.58, 0.8, 1], tp = ts.map(trunkPt);
    const rad = [h * 0.021, h * 0.017, h * 0.013, h * 0.0095, h * 0.0062, h * 0.0028];
    const cop = tint(P.trunkHi, 1.06);
    const bark = [[tint(P.trunk, 0.8), P.trunk], [P.trunk, tint(P.trunk, 1.2)], [tint(P.trunk, 1.15), cop], [cop, tint(cop, 1.12)], [tint(cop, 1.1), tint(cop, 1.22)]];
    for (let i = 0; i < 5; i++) K.limb(tp[i], tp[i + 1], rad[i], rad[i + 1], { color: bark[i][0], color2: bark[i][1], mottle: 0.9, ink: 0.55, edge: false }, 6);
    for (let k = 0; k < 4; k++) { const a = k * 1.6 + r(); K.limb([x, y0 + 0.5, z], [x + Math.cos(a) * h * 0.035, y0 - 0.05, z + Math.sin(a) * h * 0.035], rad[0] * 0.8, rad[0] * 0.3, { color: bark[0][0], ink: 0.4, edge: false }, 4); }
    // dead stubs on the bare lower trunk
    for (let k = 0; k < 2 + (r() * 2 | 0); k++) { const t = 0.2 + r() * 0.3, c = trunkPt(t), a = r() * TAU; K.limb(c, [c[0] + Math.cos(a) * 0.7, c[1] + 0.25 + r() * 0.4, c[2] + Math.sin(a) * 0.7], rad[2] * 0.45, rad[3] * 0.25, { color: tint(P.trunk, 1.35), ink: 0.35, edge: false }, 4); }
    const pads = 8 + ((r() * 3) | 0);
    for (let i = 0; i < pads; i++) {
      const f = i / (pads - 1), t = 0.46 + f * 0.52, c = trunkPt(t);
      const ang = side + (i % 2 ? 0 : PI) * 0.35 + i * 2.4 + (r() - 0.5) * 1.4;
      const off = (1.1 - f * 0.72) * h * 0.11 * (0.55 + r() * 0.9) * (1 + 0.35 * Math.cos(ang - side));
      const px = c[0] + Math.cos(ang) * off * 1.25, pz = c[2] + Math.sin(ang) * off * 0.75, py = c[1] + 0.25 + off * 0.18 + r() * 0.5, pr = h * (0.074 - f * 0.032) * (0.7 + r() * 0.6);
      // the limb reaches the pad in two segments with an elbow, and a side twig
      const el = [(c[0] + px) / 2 + (r() - 0.5) * 0.3, (c[1] + py) / 2 - 0.15 - r() * 0.2, (c[2] + pz) / 2];
      K.limb(c, el, rad[3] * 0.7, rad[4] * 0.6, { color: tint(P.trunkHi, 0.9), ink: 0.35, edge: false }, 4);
      K.limb(el, [px, py - pr * 0.2, pz], rad[4] * 0.6, rad[5] * 0.7, { color: P.trunkHi, ink: 0.3, edge: false }, 4);
      const base = tint(P.pine, 0.8 + r() * 0.4), nc = low ? 3 : 5;
      for (let k = 0; k < nc; k++) {   // overlapping irregular clusters: lit tops, darker undersides
        const a = k * 2.1 + r(), d = k ? pr * (0.5 + r() * 0.45) : 0, cs = pr * (k ? 0.5 + r() * 0.35 : 0.95);
        K.add(clG, { p: [px + Math.cos(a) * d * 1.15, py + (k ? (r() - 0.35) * pr * 0.35 : 0), pz + Math.sin(a) * d * 0.85], s: [cs * 1.15, cs * (0.4 + r() * 0.14), cs * 0.95], r: [(r() - 0.5) * 0.4, r() * PI, (r() - 0.5) * 0.4], color: tint(base, 0.66), color2: tint(base, 1.4 + (k ? 0.06 : 0)), mottle: 1, ink: 0.7, edge: false });
      }
      for (let k = 0; k < (low ? 4 : 9); k++) {   // needle tufts along the rim
        const a = r() * TAU, d = pr * (0.85 + r() * 0.35);
        K.add(tuftG, { p: [px + Math.cos(a) * d * 1.15, py + (r() - 0.45) * pr * 0.3, pz + Math.sin(a) * d * 0.85], s: [pr * 0.34, pr * (0.38 + r() * 0.25), pr * 0.34], r: [Math.sin(a) * 1.25, 0, -Math.cos(a) * 1.25 + (r() - 0.5) * 0.4], color: tint(base, 0.95 + r() * 0.3), ink: 0.5, edge: false });
      }
    }
  };
  const fir = (x, z, h, seed) => {
    const r = rng(seed), y0 = hgt(x, z) - 0.2, tiers = low ? 6 : 9, base = tint(P.pine, 0.85 + r() * 0.3);
    K.cyl(h * 0.03, h * 0.02, h * 0.3, [x, y0 + h * 0.15, z], { color: P.trunk, ink: 0.4, edge: false }, 5);
    for (let i = 0; i < tiers; i++) {
      const f = i / (tiers - 1), rr = (1 - f * 0.88) * h * 0.2 * (0.9 + r() * 0.2), ch = h * (0.15 - f * 0.05), y = y0 + h * 0.14 + f * h * 0.8, cx = x + (r() - 0.5) * 0.15, cz = z + (r() - 0.5) * 0.15;
      K.add(new THREE.ConeGeometry(rr, ch, 8), { p: [cx, y + ch / 2, cz], r: [0, r() * 6, 0], color: tint(base, 0.7 + 0.28 * f), color2: tint(base, 1.1 + 0.25 * f), mottle: 1, ink: 0.65, edge: false });
      for (let k = 0; k < (low ? 5 : 8); k++) {   // drooping boughs hang off the tier rim
        const a = k * TAU / (low ? 5 : 8) + r() * 0.5;
        K.add(tuftG, { p: [cx + Math.cos(a) * rr * 0.9, y - ch * 0.05, cz + Math.sin(a) * rr * 0.9], s: [rr * 0.34, rr * 0.55, rr * 0.34], r: [Math.sin(a) * -0.55, 0, Math.cos(a) * 0.55], color: tint(base, 0.78 + 0.3 * f), ink: 0.5, edge: false });
      }
    }
  };
  // [x, z, height]: the tall stand behind and left of the studio, a pair behind the birch, a few small ones on the lower slope
  [[-6.4, -8.0, 14], [-4.8, -10.8, 15.5], [-7.4, -12.5, 12.5], [-3.4, -15.0, 16.5], [-5.8, -18, 17.5], [-2.2, -20, 14.5], [10, -9.5, 13], [12.6, -11, 15], [8.4, -25, 19]].forEach(([x, z, h], i) => scots(x, z, h, 100 + i * 17));
  [[-16.4, -5.2, 6.5], [-14.6, -3.6, 5.2], [-17.8, -6.5, 7], [-9.6, 3.0, 3.4], [-11.2, -0.8, 4.4]].forEach(([x, z, h], i) => { if (hgt(x, z) > -3) fir(x, z, h, 400 + i * 11); });

  /* ----- the birch: white bark with black dashes, gold crown of leaf clusters, loose leaves that flutter ----- */
  const bx = 7.2, bz = 1.4, by = hgt(bx, bz) - 0.2, br = rng(909);
  const bpt = [[bx, by, bz], [bx - 0.1, by + 3.0, bz - 0.05], [bx - 0.5, by + 6.0, bz - 0.1], [bx - 0.3, by + 8.6, bz - 0.2]];
  const brad = [0.3, 0.24, 0.17, 0.08];
  for (let i = 0; i < 3; i++) K.limb(bpt[i], bpt[i + 1], brad[i], brad[i + 1], { color: P.birchBark, color2: tint(P.birchBark, 1.04), mottle: 0.4, ink: 0.8, edge: false }, 8);
  for (let i = 0; i < (low ? 60 : 110); i++) {
    const t = br(), seg = Math.min(2, Math.floor(t * 3)), u = t * 3 - seg, a = bpt[seg], b = bpt[seg + 1], rad0 = brad[seg] + (brad[seg + 1] - brad[seg]) * u, ph = br() * TAU;
    K.add(G.box, { p: [a[0] + (b[0] - a[0]) * u + Math.cos(ph) * rad0 * 0.96, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u + Math.sin(ph) * rad0 * 0.96], s: [0.04, 0.05 + br() * 0.04, 0.12 + br() * 0.2 + rad0 * 0.3], r: [0, -ph, 0], color: 0x1a1a1c, ink: 0, edge: false });
  }
  const crown = [];
  const knot = (p, k) => K.add(G.sphere, { p, s: [0.1 * k, 0.065 * k, 0.1 * k], color: 0x1b1b1d, ink: 0, edge: false });
  const twig = (a, b, rad0, rad1) => K.limb(a, b, rad0, rad1, { color: P.birchBark, color2: tint(P.birchBark, 0.9), ink: 0.45, edge: false }, 4);
  const branchAt = (t, ang, len, up) => {
    const f = t * 3, seg = Math.min(2, Math.floor(f)), u = f - seg, a = bpt[seg], b = bpt[seg + 1];
    const s = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
    const m = [s[0] + Math.cos(ang) * len * 0.5, s[1] + up * 0.45, s[2] + Math.sin(ang) * len * 0.3];
    const e = [s[0] + Math.cos(ang) * len, s[1] + up, s[2] + Math.sin(ang) * len * 0.6];
    knot(s, 1.2);
    K.limb(s, m, 0.1, 0.06, { color: P.birchBark, ink: 0.5, edge: false }, 5); K.limb(m, e, 0.06, 0.03, { color: P.birchBark, ink: 0.5, edge: false }, 5);
    // the branch forks: two twigs, each ends in a cluster of leaf cards
    for (const sd of [-1, 1]) {
      const ta = ang + sd * (0.55 + br() * 0.4), tl = 0.8 + br() * 0.5, te = [m[0] + Math.cos(ta) * tl, m[1] + 0.3 + br() * 0.6, m[2] + Math.sin(ta) * tl * 0.6];
      twig(m, te, 0.035, 0.015); knot(m, 0.6); crown.push([te[0], te[1] + 0.05, te[2], 0.5 + br() * 0.25]);
    }
    crown.push([e[0], e[1] + 0.15, e[2], 0.55 + br() * 0.3]);
    crown.push([m[0], m[1] + 0.35, m[2], 0.42 + br() * 0.2]);
  };
  [[0.52, 0.2, 1.6, 1.4], [0.6, 3.0, 1.9, 1.6], [0.68, 5.1, 1.7, 1.5], [0.76, 1.0, 1.9, 1.8], [0.85, 4.1, 1.5, 1.5], [0.9, 2.2, 1.2, 1.4], [0.4, 4.0, 1.3, 0.9], [0.97, 5.6, 0.9, 1.2]].forEach((q) => branchAt(...q));
  for (let k = 0; k < 3; k++) { const a = k * 2.1 + 0.4, e = [bpt[3][0] + Math.cos(a) * 0.6, bpt[3][1] + 0.9 + k * 0.3, bpt[3][2] + Math.sin(a) * 0.4]; twig(bpt[3], e, 0.06, 0.02); knot(bpt[3], 1); crown.push([e[0], e[1] + 0.2, e[2], 0.55 + br() * 0.25]); }
  const golds = [P.birchLeaf, tint(P.birchLeaf, 1.12), P.birchLeaf2, tint(P.birchLeaf, 0.88), tint(P.birchLeaf, 1.22)];
  // leaf cards: a flat diamond (8 triangles), clustered round each twig end in two or three golds
  const card = new THREE.OctahedronGeometry(1, 0), perCl = low ? 15 : 34;
  crown.forEach(([cx, cy, cz, cr], i) => {
    for (let k = 0; k < perCl; k++) {
      const a = br() * TAU, e = (br() - 0.35) * PI, rr = cr * (0.35 + br() * 0.75), c = golds[(i + k * 2) % 5], ls = 0.2 + br() * 0.13;
      K.add(card, { p: [cx + Math.cos(a) * Math.cos(e) * rr * 1.1, cy + Math.sin(e) * rr * 0.8, cz + Math.sin(a) * Math.cos(e) * rr], r: [(br() - 0.5) * 1.6, br() * 3.2, (br() - 0.5) * 1.6], s: [ls, 0.018, ls * 0.62], color: tint(c, 0.85 + br() * 0.2), color2: tint(c, 1.3), ink: 0.25, edge: false, glow: gl(P.leafG), anim: { k: 1, amp: 0.25, phase: i * 0.9 + k * 0.5, w: 1 } });
    }
  });
  const leaf = leafGeo();
  K.add(G.sphere, { p: [bx + P.shadow[4], hgt(bx + P.shadow[4], bz - 0.3) + 0.01, bz - 0.3], s: [P.shadow[5], 0.1, P.shadow[6]], color: shadowC, ink: 0, edge: false, mottle: 0.3 });
  for (let i = 0; i < 18; i++) { const a = br() * TAU, d = 0.5 + br() * 3.2, x = bx + Math.cos(a) * d, z = bz + Math.sin(a) * d * 0.8; K.add(leaf, { p: [x, hgt(x, z) + 0.03, z], r: [-PI / 2 + (br() - 0.5) * 0.4, 0, br() * 6], s: [0.2, 0.2, 0.2], color: golds[i % 5], ink: 0, edge: false }); }
  const main = K.build(mats); scene.add(main);

  /* ----- far ridges: flat cut-outs stepping back into the fog; the mast stands on the second ----- */
  const FR = new Kit(film, P.ink);
  const ridgeDef = [[-130, 7.5, 5.5, 3, 0], [-185, 10, 7.5, 5, 1], [-245, 12, 9, 7, 2], [-310, 12, 10, 11, 3]];
  const ridgeProf = (seed, base, amp, k) => (x) => {
    const u = x * 0.018 + seed * 7.3;
    const lo = Math.sin(u) * 0.5 + Math.sin(u * 2.3 + 1.7) * 0.3 + Math.sin(u * 4.7 + seed) * 0.12;
    return base + amp * (0.5 + 0.6 * lo) * (0.65 + 0.35 * sst(40, -90, x)) + Math.sin(u * 13) * 0.18;
  };
  const profs = ridgeDef.map(([z, base, amp, , i]) => ridgeProf(i + 2, base, amp));
  ridgeDef.forEach(([z, base, amp, , i], idx) => {
    const reach = (64 - z) * 0.62 + 40;
    FR.add(lookoutRidge(profs[idx], -reach - 40, reach + 70, 120, -1), { p: [0, 0, z], color: tint(P.ridge[3 - idx], 1.35), color2: tint(P.ridge[3 - idx], 0.95), mottle: 0, ink: 0, edge: false });
  });
  // small pines along the near two ridge crests
  const cone = new THREE.ConeGeometry(1, 1, 5);
  for (let idx = 0; idx < 2; idx++) {
    const z = ridgeDef[idx][0];
    for (let i = 0; i < (low ? 40 : 90); i++) {
      const x = -75 + (i / 90) * 130 + rand() * 1.6, yy = profs[idx](x);
      if (rand() < 0.3) continue;
      if (yy < 3) continue;
      const hh = 1.4 + rand() * rand() * 4.2;
      FR.add(cone, { p: [x, yy - 0.2 + hh * 0.5, z + 0.3], s: [hh * 0.24, hh, hh * 0.24], r: [0, 0, (rand() - 0.5) * 0.12], color: tint(P.ridge[3 - idx], 0.62 + rand() * 0.14), mottle: 0, ink: 0, edge: false });
    }
  }
  const mastX = -72, mastZ = ridgeDef[1][0] + 0.5, mastY = profs[1](mastX) + 0.2, MH = 11.5;
  for (const [dx, dz] of [[-0.5, 0], [0.5, 0]]) FR.limb([mastX + dx, mastY, mastZ + dz], [mastX + dx * 0.35, mastY + MH, mastZ], 0.1, 0.06, { color: tint(P.ridge[1], 0.55), ink: 0, edge: false }, 4);
  for (let i = 0; i < 8; i++) {
    const y0 = mastY + (i / 8) * MH, y1 = mastY + ((i + 1) / 8) * MH, w0 = 0.5 - 0.65 * (i / 8) * 0.5 + 0.05, w1 = 0.5 - 0.65 * ((i + 1) / 8) * 0.5 + 0.05;
    FR.line([mastX - w0, y0, mastZ], [mastX + w1, y1, mastZ], tint(P.ridge[1], 0.5)); FR.line([mastX + w0, y0, mastZ], [mastX - w1, y1, mastZ], tint(P.ridge[1], 0.5));
  }
  FR.limb([mastX, mastY + MH, mastZ], [mastX, mastY + MH + 2.4, mastZ], 0.05, 0.03, { color: tint(P.ridge[1], 0.5), ink: 0, edge: false }, 4);
  FR.box(1.2, 0.12, 0.1, [mastX, mastY + MH * 0.55, mastZ], { color: tint(P.ridge[1], 0.5), ink: 0, edge: false });
  const farG = FR.build(mats); scene.add(farG);

  /* ----- sea of fog, cloud banks, smoke, falling leaves and the beacon, birds ----- */
  const fog = lookoutFog(ctx, terrTex, TB); scene.add(fog);
  scene.add(lookoutPuffs(ctx, hgt, P.stars ? { lit: 0x8f9dc9, mid: 0x6571a0, shade: 0x35416a, warm: 0, ink: 0x1a2240 } : P.cloud));
  const bw = low ? 1024 : 2048, bh = low ? 128 : 256, clouds = [];
  const bankDefs = P.stars ? [[60, 34, -380, 360, 38, 31, 3], [-120, 28, -400, 300, 30, 55, 3]] : [[70, 40, -380, 380, 46, 31, 4], [-130, 24, -400, 300, 32, 55, 3], [150, 70, -390, 260, 36, 61, 2]];
  bankDefs.forEach(([x, y, z, w, h, sd, bands], i) => {
    const m = cloudMesh(paintBank(bw, bh, sd, P.cloud, { bands, rise: 0.55, ry0: 11, ryk: 20 }), w, h, P.cloudOp);
    m.position.set(x, y, z); m.userData.x0 = x; m.userData.k = i; scene.add(m); clouds.push(m);
  });
  const chW = S.at(chx, chTop + 0.8, chz);
  const smoke = smokeMesh(2.6, 8, P.stars ? 0xaab4d4 : 0xf2ece4, ctx); smoke.position.set(chW[0] + 0.1, chW[1] + 4, chW[2]); scene.add(smoke);
  const NL = low ? 7 : 14, fall = lookoutPoints(ctx, NL), fr = rng(77), seeds = Array.from({ length: NL }, () => [fr(), 0.35 + fr() * 0.35, fr() * TAU, 0.4 + fr() * 0.8]);
  scene.add(fall.pts);
  const beaconW = [mastX, mastY + MH + 2.5, mastZ];
  fall.pos.setXYZ(NL, ...beaconW);
  // birds: gulls with bent wings (an M seen head-on), flapped by squashing the group in y; they fly mostly along the view axis so the M shows
  const birds = [0, 1, 2].map((i) => {
    const B = new Kit(film, P.ink), bc = P.stars ? 0x1b2036 : 0x2b3236;
    B.add(G.sphere, { p: [0, 0, 0], s: [0.5, 0.15, 0.16], color: bc, ink: 0.8, edge: false });
    B.sphere(0.12, [0.5, 0.04, 0], { color: bc, ink: 0.7, edge: false });
    B.add(new THREE.ConeGeometry(0.16, 0.5, 3), { p: [-0.62, 0, 0], r: [0, 0, PI / 2], s: [1, 1, 0.25], color: bc, ink: 0.6, edge: false });
    const seg = (sg, y0, z0, y1, z1, ch) => { const dy = y1 - y0, dz = z1 - z0, L = Math.hypot(dy, dz); B.add(G.box, { p: [-0.05, (y0 + y1) / 2, sg * (z0 + z1) / 2], s: [ch, 0.045, L], r: [-sg * Math.atan2(dy, dz), 0, 0], color: bc, ink: 0.8, edge: false }); };
    for (const sg of [-1, 1]) { seg(sg, 0.05, 0.1, 0.62, 1.05, 0.5); seg(sg, 0.62, 1.05, 0.3, 2.1, 0.36); }
    const g = B.build(mats); const root = new THREE.Group(); root.add(g); root.scale.setScalar(0.62 - i * 0.06); scene.add(root); return root;
  });

  function resize(aspect) {
    const tall = aspect < 1.2, D0 = 64, hwid = tall ? 12 : (aspect >= 1.5 ? 24 : 20.5);
    const lx = tall ? 0.2 : (aspect >= 1.5 ? -9.5 : -4.4), ly = tall ? 20.4 : (aspect >= 1.5 ? 8.6 : 7.3), hw2 = hwid;
    const su = sky.material.uniforms; su.uSunDir.value.set(...(tall ? P.sunDirT : P.sunDir)).normalize(); su.uMoonDir.value.set(...(tall && P.moonDirT ? P.moonDirT : P.moonDir)).normalize();
    camera.aspect = aspect;
    camera.position.set(lx + 6, ly + 0.8, D0);
    camera.fov = 2 * Math.atan((hw2 / aspect) / D0) * 180 / PI;
    camera.lookAt(lx, ly, 0);
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  }
  const flickU = mats.fill.uniforms.uFlick, tmpV = new THREE.Vector3();
  function update(dt, t) {
    flickU.value = 0.8 + 0.1 * Math.sin(t * 2.3) + 0.06 * Math.sin(t * 7.1 + 1) + 0.04 * Math.sin(t * 13.7 + 2);
    birds.forEach((b, i) => {
      const a = t * (0.08 + i * 0.01) + i * 2.1 + 0.6, rx = 3 + i * 1.2, rz = 11 + i * 3, sc = 0.62 - i * 0.06;
      b.position.set(12 + i * 4.5 + Math.cos(a) * rx, 16.5 + i * 2.2 + Math.sin(a * 2 + i) * 0.5, -30 + Math.sin(a) * rz);
      b.rotation.y = -a - PI / 2; b.rotation.z = Math.cos(a) * 0.14;
      b.scale.y = sc * (0.55 + 0.45 * Math.sin(t * (2.1 + i * 0.25) + i * 2 + 1.0));
    });
    const lp = fall.pos;
    for (let i = 0; i < NL; i++) {
      const [ph, sp, w, sw] = seeds[i], u = (t * 0.045 * sp + ph) % 1;
      lp.setXYZ(i, bx - 0.4 + Math.sin(u * 9 + w) * 1.0 * sw + u * 3.6 * (0.4 + sw * 0.5) + (ph - 0.5) * 3, by + 9.4 - u * 11.6 + Math.sin(t * 1.7 + w) * 0.1, bz + Math.cos(u * 7 + w) * 1.2);
    }
    lp.setXYZ(NL, ...beaconW); lp.needsUpdate = true;
    const ph = (t % 1.9) / 1.9; fall.mat.uniforms.uBlink.value = ph < 0.1 ? ph / 0.1 : ph < 0.22 ? 1 : ph < 0.34 ? 1 - (ph - 0.22) / 0.12 : 0;
    clouds.forEach((m) => { const k = m.userData.k; m.position.x = m.userData.x0 + Math.sin(t * (0.02 + k * 0.006) + k) * 10; });
  }
  return { scene, camera, resize, update, dispose() { tex.dispose(); terrTex.dispose(); } };
}

/* LOOKOUT-END */
/* =========================================================================
   Registry and entry point
   ========================================================================= */
/* a person with natural proportions (head about 1/7.5 of the height, legs a little under half, tapered limbs) and a posture.
   H is the height in scene units; face = -1 mirrors the figure; c = {skin, hair, top, legs, bag, shoe}. Joints are in units of H from the feet. */
const HUMAN_POSE = {
  stand: { kR: [0.06, 0.27, 0.02], fR: [0.075, 0.02, 0.02], hL: [-0.15, 0.48, 0], hR: [0.155, 0.48, 0] },
  talk: { kR: [0.06, 0.27, 0.02], fR: [0.08, 0.02, 0.03], eR: [0.21, 0.73, 0.03], hR: [0.25, 0.91, 0.05], eL: [-0.17, 0.62, 0.04], hL: [-0.07, 0.53, 0.06], lean: 0.02 },
  carry: { eL: [-0.16, 0.63, 0.05], hL: [-0.19, 0.49, 0.06], bag: [-0.2, 0.41, 0.07], hR: [0.16, 0.46, 0], lean: -0.02 },
  lean: { lean: 0.05, kR: [0.07, 0.27, 0.04], fR: [0.15, 0.02, 0.03], fL: [-0.04, 0.02, 0], hL: [-0.15, 0.5, 0.02], eR: [0.2, 0.62, 0.02], hR: [0.1, 0.52, 0.05] },
  walk: { kR: [0.065, 0.31, 0.08], fR: [0.07, 0.1, 0.13], kL: [-0.06, 0.26, -0.04], fL: [-0.065, 0.02, -0.1], eL: [-0.17, 0.62, 0.07], hL: [-0.17, 0.52, 0.12], hR: [0.17, 0.53, -0.1], lean: 0.015 },
  read: { eL: [-0.11, 0.62, 0.06], hL: [-0.05, 0.69, 0.12], eR: [0.11, 0.62, 0.06], hR: [0.05, 0.69, 0.12], book: [0, 0.69, 0.13], bow: 0.025, kR: [0.06, 0.27, 0.02], fR: [0.08, 0.02, 0.02] },
  wave: { eR: [0.2, 0.8, 0.02], hR: [0.22, 0.97, 0.03], hL: [-0.15, 0.48, 0], kR: [0.06, 0.27, 0.02], fR: [0.08, 0.02, 0.02] }
};
function human(K, x, y, z, H, c, pose = 'stand', ph = 0, face = 1, sway = 0.025) {
  const o = HUMAN_POSE[pose] || {}, an = (w) => ({ k: 2, amp: sway, phase: ph, w });
  const J = { hipL: [-0.055, 0.5, 0], hipR: [0.055, 0.5, 0], kL: [-0.058, 0.27, 0], kR: [0.058, 0.27, 0], fL: [-0.06, 0.02, 0], fR: [0.06, 0.02, 0], sL: [-0.125, 0.8, 0], sR: [0.125, 0.8, 0], eL: [-0.15, 0.63, 0.01], eR: [0.15, 0.63, 0.01], hL: [-0.155, 0.47, 0.01], hR: [0.155, 0.47, 0.01], ...o };
  const lean = o.lean || 0, bow = o.bow || 0;
  const Pt = (v, w = 0) => [x + (v[0] + lean * w) * face * H, y + v[1] * H, z + (v[2] + bow * w) * H];
  const skin = c.skin, top = c.top, legs = c.legs, shoe = c.shoe ?? 0x2a2420;
  const L = (a, b, ra, rb, col, wa, wb, seg = 7) => K.limb(Pt(a, wa), Pt(b, wb), ra * H, rb * H, { color: col, ink: 0.5, anim: an((wa + wb) / 2) }, seg);
  // legs and shoes
  L(J.hipL, J.kL, 0.062, 0.046, legs, 0.05, 0.03); L(J.kL, J.fL, 0.046, 0.034, legs, 0.03, 0.02);
  L(J.hipR, J.kR, 0.062, 0.046, legs, 0.05, 0.03); L(J.kR, J.fR, 0.046, 0.034, legs, 0.03, 0.02);
  for (const [f, s] of [[J.fL, 0], [J.fR, 1]]) { const q = Pt(f, 0.02); K.box(0.07 * H, 0.04 * H, 0.14 * H, [q[0], q[1] + 0.012 * H, q[2] + 0.035 * H], { color: shoe, ink: 0.5, edge: false, anim: an(0.02) }); }
  // torso (flattened front to back), pelvis, neck
  const tb = Pt([0, 0.52, 0], 0.15), tt = Pt([0, 0.8, 0], 0.7);
  K.add(cylGeo(0.092 * H, 0.122 * H, Math.hypot(tt[0] - tb[0], tt[1] - tb[1], tt[2] - tb[2]), 10), { p: [(tb[0] + tt[0]) / 2, (tb[1] + tt[1]) / 2, (tb[2] + tt[2]) / 2], s: [1, 1, 0.66], r: [0, 0, face * lean * 2.2], color: top, color2: tintHex(top, 1.15), ink: 0.55, anim: an(0.4) });
  K.add(G.sphere, { p: Pt([0, 0.5, 0], 0.05), s: [0.1 * H, 0.062 * H, 0.066 * H], color: legs, ink: 0.45, edge: false, anim: an(0.05) });
  const nk = Pt([0, 0.85, 0], 0.8);
  K.limb(Pt([0, 0.8, 0], 0.7), [nk[0], nk[1] + 0.05 * H, nk[2]], 0.03 * H, 0.026 * H, { color: skin, ink: 0.4, edge: false, anim: an(0.8) }, 6);
  // arms: sleeves to the elbow, bare forearms
  for (const k of ['L', 'R']) {
    const sh = J['s' + k], el = J['e' + k], hd = J['h' + k];
    K.add(G.sphere, { p: Pt(sh, 0.7), s: [0.043 * H, 0.043 * H, 0.043 * H], color: top, ink: 0.45, edge: false, anim: an(0.5) });
    L(sh, el, 0.04, 0.034, top, 0.7, 0.5); L(el, hd, 0.033, 0.027, c.sleeve ?? top, 0.5, 0.45);
    K.add(G.sphere, { p: Pt(hd, 0.45), s: [0.032 * H, 0.036 * H, 0.03 * H], color: skin, ink: 0.4, edge: false, anim: an(0.45) });
  }
  // head: ellipsoid, hair, small nose so the turn of the head reads
  const hc = Pt([0, 0.935, 0], 1);
  K.add(G.sphere, { p: hc, s: [0.063 * H, 0.075 * H, 0.066 * H], color: skin, ink: 0.55, anim: an(0.9) });
  K.add(G.sphere, { p: [hc[0], hc[1] + 0.014 * H, hc[2] - 0.008 * H], s: [0.067 * H, 0.068 * H, 0.07 * H], color: c.hair, ink: 0.4, edge: false, anim: an(0.9) });
  K.add(G.sphere, { p: [hc[0], hc[1] - 0.008 * H, hc[2] + 0.06 * H], s: [0.012 * H, 0.014 * H, 0.014 * H], color: skin, ink: 0.3, edge: false, anim: an(0.9) });
  if (o.bag && c.bag) { const b = Pt(o.bag, 0.1); K.box(0.12 * H, 0.15 * H, 0.06 * H, b, { color: c.bag, ink: 0.55, anim: an(0.3) }); L(o.hL, [o.bag[0], o.bag[1] + 0.07, o.bag[2]], 0.012, 0.012, c.bag, 0.3, 0.3, 4); }
  if (o.book) K.box(0.1 * H, 0.075 * H, 0.016 * H, Pt(o.book, 0.45), { color: 0xc8503a, ink: 0.5, edge: false, r: [-0.5, 0, 0], anim: an(0.45) });
}
export const FAMILIES = {
  lookout: { look: 'ink', default: 'dawn', variants: LOOKOUT, make: lookout, clear: (P) => P.clear, grade: (P) => P.grade }
};

/* build(name, variant, quality, renderer, {poster}) -> { scene, camera, clear, resize(aspect), update(dt), render(renderer), dispose() }
   scenes.js drives it exactly like the older families, except that it calls world.render() instead of renderer.render(). */
export function build(name, variant, quality, renderer, { poster = false } = {}) {
  const F = FAMILIES[name], v = F.variants[variant] ? variant : F.default, P = F.variants[v];
  const low = quality === 'low', film = F.look === 'film';
  const look = makeLook(film, low, P);
  const ctx = { P, low, look, variant: v, film, skies: [] };
  const w = F.make(ctx);
  const pipe = new Pipeline(renderer, { film, low, poster, grade: F.grade(P), look, night: v === 'night' });
  let t = 0;
  return {
    scene: w.scene, camera: w.camera, clear: F.clear(P), variant: v, resize: w.resize, get pivot() { return w.pivot; },
    update(dt) { t += dt; look.uTime.value = t; look.uSeed.value = Math.floor(t * 4) * 13.37; w.update(dt, t); },
    setDraw(value) {
      if (!Number.isFinite(value)) return false;
      const u = pipe.mat.uniforms.uDraw, next = Math.max(0, Math.min(1, value));
      if (next === u.value) return false;
      u.value = next;
      return true;
    },
    render(sheet) { ctx.skies.forEach((s) => s.sync(w.camera)); pipe.render(w.scene, w.camera, sheet); },
    dispose() { pipe.dispose(); if (w.dispose) w.dispose(); }
  };
}

/* ---------- for family modules (./families/<name>.js): the shared kit, and register() to add a family ---------- */
export { THREE, TAU, rng, rgb, v3, css, canvas, Kit, Atlas, G, cylGeo, sign, skyMesh, paintCumulus, cloudMesh, seaMesh,
  tint, tintHex, bareTree, conifer, art, slab, wire, person, patchMesh, rbox, leafGeo, rainPlane, RAIN_GLASS, RAIN_FALL,
  smokeMesh, human, inkMats, GRADIENT_SKY, SEA_SKY };
export function register(name, def) { FAMILIES[name] = def; }
