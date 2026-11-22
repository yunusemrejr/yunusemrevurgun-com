/* Bosphorus (INK): a commuter ferry crossing from right to left, gulls at its stern, the old city's domes and
   pencil minarets on the far shore, one stone tower on a rock in the water. dawn, day, night.
   Unit: 1 = about a metre. The ferry is at the origin, so the sea shader's foam ring sits at its waterline;
   the camera pulls back over the water and looks slightly left, which puts the ferry right of centre and leaves
   open water in the bottom-left under the title card. */
/* the ink kit: scenes.js puts the module on globalThis.YE_INK before it imports a family, so a versioned
   ink.js URL and this file share one instance */
const {
  THREE, TAU, Kit, Atlas, art, inkMats, skyMesh, seaMesh, SEA_SKY, paintCumulus, cloudMesh, patchMesh,
  smokeMesh, person, conifer, tint, tintHex, rng, register, G
} = globalThis.YE_INK;

const BOSPHORUS = {
  dawn: {
    ink: 0x241e30, clear: 0xd8b0a0, fog: 0xe6c4b0, fogNear: 95, fogFar: 400,
    light: 0xffe0be, shade: 0x9a8fb4, lightDir: [-0.45, 0.55, 0.7], glow: 1,
    skyTop: 0x7483ac, skyMid: 0xbfa6b8, skyHor: 0xf2c49a, sunCol: 0xffc078, sunK: 0.42, sunDir: [-0.24, 0.04, -1],
    seaDeep: 0x2c4a66, seaMid: 0x3e6a86, seaLight: 0xd8b8a8, seaInk: 0x1a2e44, haze: 0xe6c4b0,
    shore: 0x5e6078, shoreHi: 0x7e8098, shoreFar: 0x9a8fa8, dome: 0x5e5a72, stone: 0xc8bcba,
    cypress: 0x2e4438, roof: 0x6a5060, window: 0xffc878, smoke: 0xc8c4c8, gull: 0xf2f0ea, gullTip: 0xa8b0ba,
    white: 0xf2e8da, white2: 0xd8d0c8, hull: 0x2a3440, red: 0xa83a2c, funnel: 0xd0b47c, funnelTop: 0x20262a,
    deck: 0x8a6448, rail: 0xd8d0c4,
    cloud: { lit: 0xffe2c0, mid: 0xd8b8c0, shade: 0x9a8fb4, warm: 0xffc090, ink: 0x4a3a50 }, cloudOp: 1,
    grade: { paper: 0xf0dcc2, grain: 0.05, vig: 0.5, inkK: 1.3 }
  },
  day: {
    ink: 0x142838, clear: 0x9cc0d8, fog: 0xcfe0e8, fogNear: 115, fogFar: 440,
    light: 0xfff6e2, shade: 0x6e8fb4, lightDir: [-0.5, 0.7, 0.5], glow: 0,
    skyTop: 0x4a86c0, skyMid: 0x8fb8d9, skyHor: 0xdce9ee, sunCol: 0xfff4d0, sunK: 0.25, sunDir: [0.35, 0.5, -0.7],
    seaDeep: 0x1f4a6b, seaMid: 0x2d6488, seaLight: 0xc8e4ee, seaInk: 0x12344c, haze: 0xcfe0e8,
    shore: 0x5e7086, shoreHi: 0x7a8ca0, shoreFar: 0x93a8bc, dome: 0x40505e, stone: 0xe0dccc,
    cypress: 0x2c4a38, roof: 0x7a5a50, window: 0xffd08a, smoke: 0xd0d8dc, gull: 0xffffff, gullTip: 0xb0bac2,
    white: 0xf4f1e6, white2: 0xdcdace, hull: 0x2a3a44, red: 0xb23a2e, funnel: 0xd8c28e, funnelTop: 0x20262a,
    deck: 0xa8835a, rail: 0xe8e4d8,
    cloud: { lit: 0xfffaee, mid: 0xdde9ee, shade: 0x8ea8c2, warm: 0, ink: 0x1f3a52 }, cloudOp: 1,
    grade: { paper: 0xf4ecd8, grain: 0.05, vig: 0.5, inkK: 1.3 }
  },
  night: {
    ink: 0x0c1020, clear: 0x1a2342, fog: 0x2a3560, fogNear: 85, fogFar: 360,
    light: 0xa8b8e8, shade: 0x454a72, lightDir: [0.55, 0.6, -0.35], glow: 1,
    skyTop: 0x141c36, skyMid: 0x222c50, skyHor: 0x2e3a64, sunCol: 0xd8e0ff, sunK: 0.35, sunDir: [0.6, 0.45, -0.45],
    seaDeep: 0x101a30, seaMid: 0x1a2a48, seaLight: 0x6f8ab8, seaInk: 0x0a1020, haze: 0x2a3560,
    shore: 0x232c48, shoreHi: 0x333d5c, shoreFar: 0x1e2740, dome: 0x2a3450, stone: 0x4e5878,
    cypress: 0x16261e, roof: 0x2a3350, window: 0xffb45c, smoke: 0x6a7390, gull: 0xe8ecf4, gullTip: 0x8a94ac,
    white: 0x8c9ab8, white2: 0x6e7c9a, hull: 0x161e30, red: 0x7a2e2a, funnel: 0x8a7a62, funnelTop: 0x0e1420,
    deck: 0x4a4038, rail: 0x9aa4bc,
    cloud: { lit: 0x3e4864, mid: 0x2c3550, shade: 0x20283e, warm: 0, ink: 0x0e1426 }, cloudOp: 0.95,
    grade: { paper: 0xe0dce0, grain: 0.055, vig: 0.55, inkK: 1.3 }
  }
};

function bosphorus(ctx) {
  const { P, low, look } = ctx;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1.6, 0.5, 900);
  const atlas = new Atlas(low ? 1024 : 2048), ran = rng(7321);
  const lit = P.glow > 0;
  const tex = atlas.texture();
  const mats = inkMats(ctx, tex);

  /* ----- sky, painted clouds, moon ----- */
  scene.add(skyMesh(ctx, {
    glsl: SEA_SKY,
    uniforms: {
      uSkyTop: { value: new THREE.Vector3(...hexv(P.skyTop)) }, uSkyMid: { value: new THREE.Vector3(...hexv(P.skyMid)) },
      uSkyHor: { value: new THREE.Vector3(...hexv(P.skyHor)) }, uSunCol: { value: new THREE.Vector3(...hexv(P.sunCol)) },
      uSunDir: { value: new THREE.Vector3(...P.sunDir).normalize() }, uSunK: { value: P.sunK }
    }
  }));

  const clouds = [];
  const addCloud = (seed, x, y, z, w, h, o, op) => {
    const m = cloudMesh(paintCumulus(low ? 384 : 768, low ? 192 : 384, seed, P.cloud, o), w, h, op ?? P.cloudOp);
    m.position.set(x, y, z); m.userData.x0 = x; m.userData.k = seed % 7; scene.add(m); clouds.push(m); return m;
  };
  if (ctx.variant === 'day') {
    addCloud(21, 18, 86, -340, 100, 58, { tower: 1, rows: 5, r0: 0.22, wide: 1.3 });
    addCloud(35, -132, 70, -360, 90, 42, { tower: 0.45, rows: 2, r0: 0.3, wide: 1.2 });
    addCloud(48, 42, 54, -395, 46, 26, { tower: 0.3, rows: 2, r0: 0.32, wide: 1.1 });
  } else if (ctx.variant === 'dawn') {
    addCloud(21, -68, 54, -334, 92, 44, { tower: 0.7, rows: 3, r0: 0.24, wide: 1.25 });
    addCloud(35, 52, 78, -380, 62, 36, { tower: 0.5, rows: 2, r0: 0.28, wide: 1.2 });
  } else {
    addCloud(24, -84, 60, -340, 118, 44, { tower: 0.6, rows: 3, r0: 0.25, wide: 1.25 }, 0.9);
    addCloud(38, 82, 78, -380, 74, 34, { tower: 0.45, rows: 2, r0: 0.3, wide: 1.1 }, 0.85);
    const moon = patchMesh(256, 256, (x, w, h) => {
      x.fillStyle = 'rgba(228,236,255,.10)'; x.beginPath(); x.arc(w / 2, h / 2, 50, 0, TAU); x.fill();
      x.fillStyle = '#E8EEFF'; x.beginPath(); x.arc(w / 2, h / 2, 32, 0, TAU); x.fill();
      x.globalCompositeOperation = 'destination-out';
      x.beginPath(); x.arc(w / 2 + 15, h / 2 - 9, 29, 0, TAU); x.fill();
      x.globalCompositeOperation = 'source-over';
    }, 30, 30);
    moon.position.set(70, 104, -340); scene.add(moon);
  }

  /* ----- far shore: hills, houses, mosques, the stone tower and the rock light ----- */
  const S = new Kit(false, P.ink);
  const H = new Kit(false, P.ink);
  const hill = (x, y, z, sx, sy, sz, c) => H.add(G.sphere, { p: [x, y, z], s: [sx, sy, sz], color: c, color2: tintHex(c, 1.08), ink: 0, edge: false, mottle: 0.25 });
  const far = (x, y, z, sx, sy, sz, c, ink = 0.45) => S.add(G.sphere, { p: [x, y, z], s: [sx, sy, sz], color: c, color2: tintHex(c, 1.08), ink, edge: false, mottle: 0.25 });
  hill(-150, -6, -285, 150, 24, 55, P.shoreFar);
  hill(20, -7, -305, 200, 28, 60, P.shoreFar);
  hill(185, -6, -290, 130, 22, 50, tintHex(P.shoreFar, 1.05));
  hill(-118, -4, -232, 84, 19, 30, P.shoreHi);
  hill(128, -4, -236, 96, 21, 32, P.shoreHi);
  hill(30, -3, -206, 74, 13, 22, tintHex(P.shoreHi, 0.96));
  hill(0, -7, -203, 176, 17, 34, P.shoreHi);
  hill(-112, -7, -216, 104, 15, 28, tintHex(P.shoreHi, 0.95));
  hill(122, -7, -214, 116, 16, 30, tintHex(P.shoreHi, 0.97));

  // the city climbs three hill layers; walls vary ochre, cream, stone and pale blue-grey
  const walls = [0x9a7a52, 0xb8a67e, 0x8a8c86, 0x7f94a6, 0xa8875c, 0x94886f];
  hill(-70, -8, -188, 176, 20, 40, tintHex(P.shore, 1.18));
  hill(86, -8, -190, 150, 18, 38, P.shoreHi);
  hill(-8, -9, -218, 230, 27, 62, tintHex(P.shoreHi, 0.9));
  hill(-152, -7, -252, 190, 32, 74, P.shoreFar);
  hill(156, -7, -250, 186, 30, 72, P.shoreFar);
  // row 1: the waterfront
  for (let i = 0; i < 34; i++) {
    const x = -122 + i * 7.2 + ran() * 1.8, z = -156 - ran() * 10;
    const w = 3.4 + ran() * 4.0, h = 3.6 + ran() * 5.6, d = 4.2 + ran() * 3.4;
    const wall = walls[i % walls.length];
    S.box(w, h, d, [x, h / 2 - 0.2, z], { color: wall, color2: tintHex(wall, 1.14), ink: 0.55, edge: false, mottle: 0.4 });
    if (i % 3 !== 2) S.add(G.prism, { p: [x, h - 0.2, z], s: [w * 1.04, 1.5 + ran() * 1.5, d * 1.04], color: tintHex(P.roof, 0.86 + ran() * 0.24), ink: 0.5, edge: false });
    for (let k = 0; k < 3; k++) if (ran() < 0.75) S.box(0.4, 0.6, 0.1, [x + (ran() - 0.5) * w * 0.6, 0.8 + ran() * h * 0.62, z + d / 2 + 0.04], { color: lit ? P.window : tintHex(wall, 0.42), glow: lit ? 1 : 0, ink: 0, edge: false, mottle: 0 });
  }
  // row 2: on the first hill
  for (let i = 0; i < 46; i++) {
    const x = -122 + i * 5.3 + ran() * 1.6, z = -186 - ran() * 12, y = 8.0 + ran() * 3.5;
    const w = 3 + ran() * 3.4, h = 3 + ran() * 4.2, d = 3.6 + ran() * 3;
    const wall = walls[(i + 2) % walls.length];
    S.box(w, h, d, [x, y + h / 2, z], { color: wall, color2: tintHex(wall, 1.12), ink: 0.45, edge: false, mottle: 0.4 });
    S.add(G.prism, { p: [x, y + h, z], s: [w, 1.3 + ran() * 1.1, d], color: tintHex(P.roof, 0.9 + ran() * 0.16), ink: 0.4, edge: false });
    for (let k = 0; k < 3; k++) if (lit ? ran() < 0.8 : ran() < 0.5) S.box(0.34, 0.5, 0.1, [x + (ran() - 0.5) * w * 0.55, y + h * (0.25 + ran() * 0.5), z + d / 2 + 0.04], { color: lit ? P.window : tintHex(wall, 0.4), glow: lit ? 1 : 0, ink: 0, edge: false, mottle: 0 });
  }
  // row 3: small houses higher on the hill
  for (let i = 0; i < 40; i++) {
    const x = -112 + i * 5.8 + ran() * 1.6, z = -208 - ran() * 14, y = 13.0 + ran() * 4.0;
    const w = 2.4 + ran() * 2.6, h = 2.4 + ran() * 3, d = 3 + ran() * 2.4;
    const wall = walls[(i + 4) % walls.length];
    S.box(w, h, d, [x, y + h / 2, z], { color: wall, color2: tintHex(wall, 1.1), ink: 0.4, edge: false, mottle: 0.4 });
    S.add(G.prism, { p: [x, y + h, z], s: [w, 1.1 + ran() * 0.9, d], color: tintHex(P.roof, 0.86 + ran() * 0.2), ink: 0.35, edge: false });
    if (lit && ran() < 0.8) S.box(0.3, 0.44, 0.1, [x, y + h * 0.45, z + d / 2 + 0.04], { color: P.window, glow: 1, ink: 0, edge: false, mottle: 0 });
  }

  // an imperial mosque: shallow dome on an arched drum, cascading half-domes, four balconied minarets
  const dome = (px, py, pz, rx, ry, rz, c = P.dome) => S.add(G.sphere, { p: [px, py, pz], s: [rx, ry, rz], color: c, color2: tintHex(c, 1.24), ink: 0.6, edge: false, mottle: 0.3 });
  const mosque = (cx, y0, cz, sc, minarets) => {
    S.box(25 * sc, 1.5 * sc, 18 * sc, [cx, y0 - 0.75 * sc, cz], { color: tintHex(P.stone, 0.9), color2: tintHex(P.stone, 1.05), ink: 0.55, edge: false, mottle: 0.3 });
    S.box(19 * sc, 7.4 * sc, 12.5 * sc, [cx, y0 + 3.7 * sc, cz], { color: tintHex(P.shore, 1.02), color2: tintHex(P.shore, 1.22), ink: 0.6, edge: false, mottle: 0.35 });
    // arched windows along the prayer hall
    for (let i = -3; i <= 3; i++) S.box(0.55 * sc, 1.25 * sc, 0.16, [cx + i * 2.3 * sc, y0 + 4.1 * sc, cz + 6.28 * sc], { color: lit ? P.window : tintHex(P.shore, 0.5), glow: lit ? 1 : 0, ink: 0.35, edge: false, mottle: 0 });
    // drum with a ring of window arches
    S.cyl(8.6 * sc, 8.4 * sc, 2.6 * sc, [cx, y0 + 8.4 * sc, cz], { color: tintHex(P.stone, 0.94), color2: tintHex(P.stone, 1.08), ink: 0.55, edge: false }, 20);
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * TAU, rx = Math.sin(a) * 8.5 * sc, rz = Math.cos(a) * 8.5 * sc;
      S.box(0.5 * sc, 1.05 * sc, 0.16, [cx + rx, y0 + 8.45 * sc, cz + rz], { r: [0, a, 0], color: tintHex(P.shore, 0.52), ink: 0.35, edge: false, mottle: 0 });
    }
    dome(cx, y0 + 10.0 * sc, cz, 8.2 * sc, 5.1 * sc, 8.2 * sc);
    S.cyl(0.2 * sc, 0.1 * sc, 2.8 * sc, [cx, y0 + 16.2 * sc, cz], { color: 0xC9A24A, ink: 0.4, edge: false }, 5);
    // cascading half-domes and corner cupolas
    for (const [dx, dz, rr, yy] of [[-6.4, 0, 4.6, 6.4], [6.4, 0, 4.6, 6.4], [0, -6.6, 4.2, 6.2], [0, 6.6, 4.2, 6.2], [-8.9, -5.8, 2.5, 4.4], [8.9, -5.8, 2.5, 4.4], [-8.9, 5.8, 2.5, 4.4], [8.9, 5.8, 2.5, 4.4]]) {
      dome(cx + dx * sc, y0 + yy * sc, cz + dz * sc, rr * sc, rr * 0.6 * sc, rr * sc);
    }
    for (const sg of [-1, 1]) S.box(1.5 * sc, 4.2 * sc, 1.5 * sc, [cx + sg * 10.2 * sc, y0 + 2.1 * sc, cz + 4.4 * sc], { color: tintHex(P.stone, 0.96), ink: 0.5, edge: false });
    for (const [mx, mz, mh] of minarets) {
      const h = mh * sc, mxp = cx + mx * sc, mzp = cz + mz * sc;
      S.box(2.1 * sc, 2.4 * sc, 2.1 * sc, [mxp, y0 + 1.2 * sc, mzp], { color: tintHex(P.stone, 0.92), ink: 0.5, edge: false });
      S.cyl(0.62 * sc, 0.4 * sc, h, [mxp, y0 + h / 2 + 2.2 * sc, mzp], { color: P.stone, color2: tintHex(P.stone, 1.14), ink: 0.6, edge: false }, 9);
      for (const f of [0.6, 0.8]) {
        S.cyl(0.86 * sc, 0.86 * sc, 0.24 * sc, [mxp, y0 + 2.2 * sc + h * f, mzp], { color: tintHex(P.stone, 0.88), ink: 0.45, edge: false }, 12);
        if (lit) for (let q = 0; q < 4; q++) { const a = q / 4 * TAU; S.box(0.3 * sc, 0.16 * sc, 0.3 * sc, [mxp + Math.sin(a) * 0.62 * sc, y0 + 2.35 * sc + h * f, mzp + Math.cos(a) * 0.62 * sc], { color: P.window, glow: 1, ink: 0, edge: false, mottle: 0 }); }
      }
      S.add(new THREE.ConeGeometry(0.8 * sc, 3.3 * sc, 7), { p: [mxp, y0 + 2.2 * sc + h + 1.55 * sc, mzp], color: P.dome, color2: tintHex(P.dome, 1.22), ink: 0.55, edge: false });
      S.sphere(0.11 * sc, [mxp, y0 + 2.2 * sc + h + 3.2 * sc, mzp], { color: 0xC9A24A, ink: 0.3, edge: false });
    }
  };
  hill(-108, -6, -180, 60, 20, 30, P.shoreHi);
  mosque(-108, 7.0, -168, 1.05, [[-11.5, -4, 30], [-8, 7, 26], [10.5, -5, 32], [13, 6, 28]]);
  hill(40, -5, -212, 48, 18, 28, tintHex(P.shoreHi, 0.96));
  mosque(40, 9.5, -204, 0.68, [[-9, 3, 26], [10, -2, 23]]);

  // round stone tower with a conical cap on a hill (the Galata silhouette)
  far(-134, -4, -202, 28, 13, 18, P.shoreHi, 0.25);
  S.box(10, 3.2, 10, [-134, 7.6, -196], { color: tintHex(P.stone, 0.86), ink: 0.5, edge: false });
  S.cyl(3.2, 3.8, 18, [-134, 18, -196], { color: tintHex(P.stone, 0.86), color2: tintHex(P.stone, 1.08), ink: 0.7, edge: false, mottle: 0.4 }, 14);
  S.cyl(4.2, 4.2, 0.55, [-134, 27.2, -196], { color: tintHex(P.stone, 0.8), ink: 0.6, edge: false }, 14);
  S.add(new THREE.ConeGeometry(4.5, 5.2, 14), { p: [-134, 30.2, -196], color: P.dome, color2: tintHex(P.dome, 1.2), ink: 0.7, edge: false });

  // cypresses along the shore
  for (const [x, z, h] of [[-64, -180, 10], [-46, -183, 8], [6, -179, 9], [20, -183, 11], [27, -180, 7], [62, -196, 9], [-92, -186, 7]]) conifer(S, x, z, h, P.cypress, ran);

  // the rock light in the water, left of centre: dark rock, white tower, red-banded lantern
  far(-90, -0.9, -98, 7.6, 2.5, 6.2, 0x2a333a, 0.8);
  S.cyl(1.5, 1.9, 11.0, [-90, 6.0, -98], { color: tintHex(P.stone, 1.02), color2: tintHex(P.stone, 1.14), ink: 0.7, mottle: 0.35 }, 12);
  S.cyl(1.95, 1.95, 1.15, [-90, 11.4, -98], { color: P.red, color2: tintHex(P.red, 1.2), ink: 0.6, edge: false }, 12);
  S.cyl(1.3, 1.3, 1.5, [-90, 12.7, -98], { color: lit ? 0xFFD890 : tintHex(P.stone, 1.06), glow: lit ? 1 : 0, ink: 0.5, edge: false }, 10);
  S.add(new THREE.ConeGeometry(1.75, 1.6, 12), { p: [-90, 14.2, -98], color: P.dome, color2: tintHex(P.dome, 1.2), ink: 0.6, edge: false });
  S.cyl(0.08, 0.05, 1.5, [-90, 15.6, -98], { color: 0xC9A24A, ink: 0.3, edge: false }, 5);
  S.box(0.5, 1.4, 0.08, [-88.2, 5.2, -98], { color: 0x2a2a2e, ink: 0.4, edge: false });
  scene.add(H.build(mats));
  scene.add(S.build(mats));

  /* ----- the ferry ----- */
  const win = art(atlas, 1024, 96, (x, w, h) => {
    x.fillStyle = '#E8E4D8'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) {
      const px = 8 + i * 63, warm = lit && ran() < 0.86;
      x.fillStyle = warm ? (ran() < 0.3 ? '#FFD8A0' : '#F4B860') : (ran() < 0.5 ? '#3A5068' : '#4A6078');
      x.fillRect(px, 15, 46, 66);
      x.fillStyle = 'rgba(255,255,255,.2)'; x.fillRect(px + 5, 19, 36, 9);
    }
    x.fillStyle = '#20262A'; x.fillRect(0, 0, w, 6);
  });
  const flagArt = art(atlas, 128, 80, (x, w, h) => {
    x.fillStyle = '#C8342E'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#F4F0E6'; x.beginPath(); x.arc(52, 40, 19, 0, TAU); x.fill();
    x.fillStyle = '#C8342E'; x.beginPath(); x.arc(60, 36, 15, 0, TAU); x.fill();
    x.fillStyle = '#F4F0E6'; x.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 3.1 : 7.4; x.lineTo(79 + Math.cos(a) * rr, 40 + Math.sin(a) * rr); }
    x.closePath(); x.fill();
  });

  const K = new Kit(false, P.ink);
  const C = { white: P.white, white2: P.white2, hull: P.hull, red: P.red, funnel: P.funnel, top: P.funnelTop, deck: P.deck, rail: P.rail };
  const panel = (p, s, r, o = {}) => K.add(G.plane, { p, s: [s[0], s[1], 1], r, tex: win, ink: 0, edge: false, mottle: 0, glow: o.glow ?? (lit ? 0.9 : 0) });
  // hull: dark lower, red boot-top, white strake, a pointed raked bow
  K.box(27.4, 1.3, 6.7, [1.4, 0.28, 0], { color: C.hull, color2: tintHex(C.hull, 1.3), ink: 1, mottle: 0.25 });
  K.add(new THREE.ConeGeometry(3.1, 4.4, 12), { p: [-13.5, 0.5, 0], s: [0.24, 1, 1], r: [0, 0, Math.PI / 2 + 0.07], color: C.hull, color2: tintHex(C.hull, 1.25), ink: 1, edge: false, mottle: 0.25 });
  K.box(27.2, 0.2, 6.8, [1.4, 0.97, 0], { color: C.red, ink: 0.8, edge: false });
  K.box(27.0, 1.05, 6.5, [1.4, 1.45, 0], { color: C.white, color2: C.white2, ink: 1, edge: false });
  K.add(new THREE.ConeGeometry(3.05, 4.6, 12), { p: [-13.6, 1.55, 0], s: [0.38, 1, 1], r: [0, 0, Math.PI / 2 + 0.09], color: C.white, color2: C.white2, ink: 1, edge: false });
  K.box(3.1, 0.14, 4.8, [-13.0, 2.06, 0], { color: C.white, color2: C.white2, ink: 0.8 });
  // sheer line: the white strake lifts toward the bow
  K.box(26.8, 0.22, 6.6, [1.5, 2.0, 0], { r: [0, 0, 0.018], color: C.white, color2: C.white2, ink: 0.8, edge: false });
  // slight overhanging main deck with a white promenade railing
  K.box(27.2, 0.16, 7.3, [0.9, 2.1, 0], { color: C.white, color2: C.white2, ink: 0.8 });
  for (let x = -11.4; x <= 13.2; x += 2.6) for (const z of [-3.58, 3.58]) K.cyl(0.04, 0.04, 0.68, [x, 2.5, z], { color: C.rail, ink: 0.3, edge: false }, 5);
  for (const z of [-3.58, 3.58]) K.box(25.6, 0.055, 0.055, [0.9, 2.82, z], { color: C.rail, ink: 0.3, edge: false });
  K.box(0.055, 0.055, 7.1, [13.35, 2.82, 0], { color: C.rail, ink: 0.3, edge: false });
  // main and upper decks, bridge, roofs
  K.box(22.4, 2.5, 6.2, [-1.4, 3.0, 0], { color: C.white, color2: C.white2, ink: 1 });
  K.box(23.0, 0.22, 6.65, [-1.4, 4.3, 0], { color: C.white2, color2: tintHex(C.white, 1.1), ink: 0.8, edge: false });
  K.box(16.2, 2.1, 5.6, [-0.4, 5.4, 0], { color: C.white, color2: C.white2, ink: 1 });
  K.box(16.9, 0.22, 6.05, [-0.4, 6.55, 0], { color: C.white2, color2: tintHex(C.white, 1.12), ink: 0.8, edge: false });
  K.box(3.5, 1.7, 5.7, [-8.6, 5.35, 0], { color: C.white, color2: C.white2, ink: 1 });
  K.box(3.9, 1.35, 4.7, [-8.3, 7.28, 0], { color: C.white, color2: C.white2, ink: 1 });
  K.box(4.25, 0.18, 5.05, [-8.3, 8.03, 0], { color: C.white2, color2: tintHex(C.white, 1.1), ink: 0.8, edge: false });
  const paneC = (p, s, r) => { const warm = lit && ran() < 0.84; K.box(s[0], s[1], 0.09, p, { r, color: warm ? (ran() < 0.35 ? 0xFFD8A0 : 0xF4B860) : (ran() < 0.5 ? 0x50718C : 0x62809A), glow: lit && warm ? 0.9 : 0, ink: 0.45, edge: false, mottle: 0 }); };
  // wheelhouse: three panes on the angled front, three on each side
  for (const z of [-1.15, 0, 1.15]) paneC([-10.2, 7.38, z], [0.82, 0.62], [0, -Math.PI / 2 + (z > 0 ? 0.38 : z < 0 ? -0.38 : 0), 0]);
  for (const z of [-2.36, 2.36]) for (const px of [-9.2, -8.2, -7.2]) paneC([px, 7.38, z], [0.72, 0.62], [0, 0, 0]);
  for (const z of [-1.2, 0, 1.2]) paneC([-10.32, 5.65, z], [0.7, 0.58], [0, -Math.PI / 2, 0]);
  // main deck: individual framed panes
  for (let i = 0; i < 12; i++) {
    const px = -10.5 + i * 1.72;
    for (const z of [-3.14, 3.14]) { paneC([px, 3.05, z], [0.98, 1.02], [0, 0, 0]); }
  }
  // upper deck: individual panes
  for (let i = 0; i < 9; i++) {
    const px = -7.1 + i * 1.72;
    for (const z of [-2.84, 2.84]) paneC([px, 5.45, z], [0.9, 0.9], [0, 0, 0]);
  }
  // two lifeboats under covers on the upper deck
  for (const bx of [-4.4, -0.6]) {
    K.add(G.sphere, { p: [bx, 6.92, 1.75], s: [1.75, 0.62, 0.62], color: C.white, color2: C.white2, ink: 0.8, edge: false });
    K.box(2.7, 0.3, 0.86, [bx, 7.42, 1.75], { color: tintHex(C.white2, 0.9), color2: C.white, ink: 0.6, edge: false });
    for (const dx of [-0.8, 0.8]) K.box(0.08, 0.55, 0.08, [bx + dx, 7.15, 1.35], { color: 0xB8B4AA, ink: 0.3, edge: false });
  }
  // stern deck, benches, rail
  K.box(8.4, 0.16, 6.3, [10.6, 1.62, 0], { color: C.deck, color2: tintHex(C.deck, 1.2), ink: 0.8 });
  for (const z of [-1.6, 0.5]) K.box(2.6, 0.16, 0.7, [10.8, 2.15, z], { color: tintHex(C.deck, 0.85), ink: 0.6, edge: false });
  for (let i = 0; i < 7; i++) {
    const x = 6.7 + i * 1.32;
    K.cyl(0.055, 0.055, 1.05, [x, 2.25, 3.02], { color: C.rail, ink: 0.4, edge: false }, 5);
    K.cyl(0.055, 0.055, 1.05, [x, 2.25, -3.02], { color: C.rail, ink: 0.4, edge: false }, 5);
  }
  K.box(8.1, 0.07, 0.07, [10.6, 2.78, 3.02], { color: C.rail, ink: 0.4, edge: false });
  K.box(8.1, 0.07, 0.07, [10.6, 2.78, -3.02], { color: C.rail, ink: 0.4, edge: false });
  K.box(0.07, 0.07, 6.1, [14.65, 2.78, 0], { color: C.rail, ink: 0.4, edge: false });
  // a lifebuoy on the port rail
  K.add(new THREE.TorusGeometry(0.42, 0.13, 6, 12), { p: [12.6, 2.35, 3.12], color: 0xD8542E, ink: 0.6, edge: false });
  // funnel, cap, steam pipe
  K.cyl(1.06, 0.94, 3.1, [3.0, 7.95, 0], { color: C.funnel, color2: tintHex(C.funnel, 1.12), ink: 1, mottle: 0.5 }, 16);
  K.cyl(0.98, 0.98, 0.5, [3.0, 9.72, 0], { color: C.top, ink: 0.8, edge: false }, 16);
  K.cyl(1.0, 1.0, 0.14, [3.0, 9.2, 0], { color: C.top, ink: 0.5, edge: false }, 16);
  K.cyl(0.16, 0.13, 2.2, [4.4, 8.4, -0.2], { color: tintHex(C.top, 1.4), ink: 0.5, edge: false }, 6);
  // masts: bow mast with a lamp, stern mast with the flag
  K.cyl(0.07, 0.05, 5.6, [-10.9, 8.8, 0], { color: 0xC8C4B8, ink: 0.5, edge: false }, 5);
  K.box(2.2, 0.06, 0.06, [-10.9, 10.4, 0], { color: 0xC8C4B8, ink: 0.4, edge: false });
  K.sphere(0.14, [-10.9, 11.65, 0], { color: lit ? 0xFFD890 : 0xE8E4D8, glow: lit ? 1 : 0, ink: 0.4 });
  K.cyl(0.06, 0.045, 4.6, [14.2, 4.1, 0], { color: 0xC8C4B8, ink: 0.5, edge: false }, 5);
  K.add(G.plane, { p: [13.25, 6.0, 0], s: [1.5, 0.92, 1], color: 0xffffff, tex: flagArt, ink: 0.5, edge: false, mottle: 0, anim: { k: 1, amp: 0.16, phase: 0.4, axis: 'x' } });
  // passengers on the stern and the upper deck
  const coats = [[0x2e3b58, 0x8a6a48], [0x6a4a3a, 0x2a2a30], [0x4a5a46, 0x5a4a3a], [0x8a3a32, 0x3a3a44], [0x3a4a5a, 0x6a5a48], [0x5a4a6a, 0x2a3038]];
  [[9.2, 1.25], [10.6, -1.5], [11.9, 0.7], [12.9, -0.9], [8.3, -0.4]].forEach(([px, pz], i) => {
    person(K, px, 1.7, pz, 0.92, { skin: [0xD8A078, 0xC89470, 0xB88464][i % 3], hair: 0x2a1d17, top: coats[i % 6][0], legs: coats[i % 6][1] }, 0.02, i * 1.3);
  });
  const ferry = new THREE.Group(); ferry.add(K.build(mats));
  const smoke = smokeMesh(4.5, 7, P.smoke, ctx); smoke.position.set(3.0, 12.2, 0); ferry.add(smoke);
  const YAW = 0.5; ferry.rotation.y = YAW;
  scene.add(ferry);

  /* ----- wake: foam strokes on the water, trailing to the right and breaking at the bow ----- */
  const W = new Kit(false, P.ink);
  const wy = 1.0, foam = 0xF6FAF6;
  const streak = (x, z, len, ang, wid) => W.box(len, 0.02, wid, [x, wy, z], { r: [0, ang, 0], color: foam, ink: 0, edge: false, mottle: 0 });
  streak(22, 0, 20, 0, 1.15); streak(24, 2.6, 15, 0.08, 0.55); streak(24, -2.6, 15, -0.08, 0.55);
  streak(14.8, 3.48, 26, 0, 0.22); streak(14.8, -3.48, 26, 0, 0.22);
  streak(22, 4.4, 16, -0.16, 0.5); streak(24, -4.0, 14, 0.2, 0.44);
  streak(30, 6.8, 12, -0.3, 0.34); streak(32, -6.2, 10, 0.34, 0.3);
  streak(18, 2.4, 8, -0.1, 0.2); streak(18, -2.2, 8, 0.12, 0.2);
  streak(-18.2, 3.6, 9, 0.62, 0.4); streak(-18.2, -3.4, 9, -0.6, 0.38);
  streak(-14.8, 0, 5, 0, 0.3);
  for (let i = 0; i < 10; i++) {
    const x = 15 + i * 1.9, z = (i % 2 ? 1 : -1) * (3.1 + i * 0.34);
    W.line([x, wy + 0.02, z], [x + 1.2, wy + 0.02, z * 1.06], foam);
  }
  const wake = W.build(mats); wake.rotation.y = YAW; scene.add(wake);

  // warm window reflections: additive strips that waver on the water
  const reflMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(0xFFC078) } },
    vertexShader: 'attribute float phase; varying vec2 vUv; varying float vPh; void main(){ vUv = uv; vPh = phase; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uTime; uniform vec3 uColor; varying vec2 vUv; varying float vPh; void main(){ float wave = 0.42 + 0.58 * sin(uTime * 1.9 + vPh + vUv.x * 7.0); float edge = smoothstep(0.0, 0.16, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y)); float across = smoothstep(0.0, 0.18, vUv.x) * smoothstep(0.0, 0.18, 1.0 - vUv.x); gl_FragColor = vec4(uColor, wave * edge * across * 0.34); }',
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending
  });
  const RP = [], RU = [], RI = [];
  let rv = 0;
  const refl = (x, z, wid, len, ph) => {
    const y = 0.94;
    RP.push(x - wid / 2, y, z, x + wid / 2, y, z, x + wid / 2, y, z + len, x - wid / 2, y, z + len);
    RU.push(0, 0, 1, 0, 1, 1, 0, 1);
    RI.push(rv, rv + 1, rv + 2, rv, rv + 2, rv + 3); rv += 4;
    phases.push(ph, ph, ph, ph);
  };
  const phases = [];
  if (lit) {
    const cy = Math.cos(YAW), sy = Math.sin(YAW);
    for (let i = 0; i < 12; i++) {
      const lx = -10.5 + i * 1.72, wx = lx * cy + 3.2 * sy, wz = -lx * sy + 3.2 * cy;
      refl(wx, wz + 0.6, 0.7, 8.5 + ran() * 3, ran() * 6.28);
    }
    for (let i = 0; i < 9; i++) {
      const lx = -7.1 + i * 1.72, wx = lx * cy + 2.9 * sy, wz = -lx * sy + 2.9 * cy;
      refl(wx, wz + 0.6, 0.6, 7 + ran() * 3, ran() * 6.28);
    }
    for (let i = 0; i < 26; i++) refl(-124 + ran() * 248, -150 + ran() * 9, 0.4 + ran() * 0.5, 3 + ran() * 4, ran() * 6.28);
    for (let i = 0; i < 6; i++) refl(-8 + ran() * 18, 6 + ran() * 10, 0.3, 3 + ran() * 3, ran() * 6.28);
  }
  if (RP.length) {
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(RP), 3));
    rg.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(RU), 2));
    rg.setAttribute('phase', new THREE.BufferAttribute(new Float32Array(phases), 1));
    rg.setIndex(RI);
    const rm = new THREE.Mesh(rg, reflMat); rm.frustumCulled = false; scene.add(rm);
    scene.add(seaMesh(ctx));
  } else scene.add(seaMesh(ctx));


  /* ----- gulls: three flapping near the stern, five gliding farther out ----- */
  const wc = P.gull, gr = P.gullTip;
  const gullBody = (() => {
    const B = new Kit(false, P.ink);
    B.add(G.sphere, { p: [0, 0, 0], s: [0.92, 0.3, 0.32], color: wc, ink: 0, edge: false });
    B.sphere(0.23, [0.96, 0.11, 0], { color: wc, ink: 0, edge: false });
    B.add(new THREE.ConeGeometry(0.066, 0.32, 4), { p: [1.3, 0.09, 0], r: [0, 0, -Math.PI / 2], color: 0xE8B04A, ink: 0, edge: false });
    B.add(new THREE.ConeGeometry(0.19, 0.58, 3), { p: [-1.05, 0.04, 0], r: [0, 0, Math.PI / 2], color: wc, ink: 0, edge: false });
    return B.build(mats);
  })();
  const gullWing = (sg) => {
    const Wg = new Kit(false, P.ink);
    // inner wing lifts, outer wing bends down; grey with a dark tip
    Wg.add(G.box, { p: [0, 0.26, sg * 0.56], s: [0.8, 0.06, 1.1], r: [-sg * 0.38, 0, 0], color: wc, ink: 0, edge: false });
    Wg.add(G.box, { p: [0.03, 0.46, sg * 1.42], s: [0.62, 0.055, 0.95], r: [-sg * 0.02, 0, 0], color: gr, ink: 0, edge: false });
    Wg.add(G.box, { p: [0.05, 0.45, sg * 1.94], s: [0.44, 0.05, 0.32], r: [-sg * -0.08, 0, 0], color: 0x2A3038, ink: 0, edge: false });
    return Wg.build(mats);
  };
  const gulls = [0, 1, 2].map((i) => {
    const root = new THREE.Group(); root.rotation.order = 'YXZ'; root.scale.setScalar(0.66 + i * 0.12);
    root.add(gullBody.clone());
    const piv = [-1, 1].map((sg) => { const pv = new THREE.Group(); pv.position.set(0.05, 0.23, sg * 0.12); pv.add(gullWing(sg)); root.add(pv); return pv; });
    root.userData.piv = piv; scene.add(root); return root;
  });
  // distant gulls: one merged Kit of bent M silhouettes
  const GF = new Kit(false, P.ink);
  for (let i = 0; i < 4; i++) {
    const x = -40 + i * 27 + ran() * 8, y = 19 + ran() * 12, z = -84 - ran() * 46;
    const s = 1.5 + ran() * 0.7, sw = { k: 2, amp: 0.04, phase: i, w: 1 };
    GF.add(G.box, { p: [x, y, z], s: [0.5 * s, 0.09, 0.15], color: wc, ink: 0, edge: false, anim: sw });
    for (const sg of [-1, 1]) {
      GF.add(G.box, { p: [x, y + 0.12 * s, z + sg * 0.34 * s], s: [0.26 * s, 0.055, 0.56 * s], r: [-sg * 0.3, 0, 0], color: gr, ink: 0, edge: false, anim: sw });
      GF.add(G.box, { p: [x, y + 0.2 * s, z + sg * 0.82 * s], s: [0.2 * s, 0.05, 0.42 * s], r: [sg * 0.28, 0, 0], color: 0x2A3038, ink: 0, edge: false, anim: sw });
    }
  }
  scene.add(GF.build(mats));

  function resize(aspect) {
    const tall = aspect < 1.2, D = tall ? 54 : 58;
    const width = tall ? 39 : (aspect >= 2.4 ? 88 : 60);
    const fovY = 2 * Math.atan((width / aspect / 2) / D) * 180 / Math.PI;
    camera.aspect = aspect; camera.fov = Math.min(70, fovY);
    if (aspect >= 2.4) {
      // travel band: ferry in the right 40%, hull clear of the bottom-quarter title card
      camera.position.set(10, 6.5, 58); camera.lookAt(-20, 5.5, 0);
    } else if (tall) {
      camera.position.set(5, 4.8, D); camera.lookAt(-2, 7.5, 0);
    } else {
      camera.position.set(9, 6.5, D); camera.lookAt(-5, 9.5, 0);
    }
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  }
  function update(dt, t) {
    ferry.position.y = Math.sin(t * 0.55) * 0.1;
    ferry.rotation.x = Math.sin(t * 0.42 + 0.6) * 0.015;
    ferry.rotation.z = Math.sin(t * 0.33 + 1.2) * 0.007;
    gulls.forEach((g, i) => {
      const a = t * (0.11 + i * 0.018) + i * 2.3, rx = 15 + i * 6, rz = 8 + i * 3;
      g.position.set(14 + Math.cos(a) * rx, 12 + i * 3.2 + Math.sin(a * 2 + i) * 0.7, -2 + Math.sin(a) * rz);
      g.rotation.set(Math.cos(a) * 0.2, -a - Math.PI / 2, 0);
      const f = 0.1 + 0.28 * Math.max(Math.sin(t * 1.85 + i * 2.1), -0.3) + Math.sin(t * 0.37 + i) * 0.05;
      g.userData.piv[0].rotation.x = f; g.userData.piv[1].rotation.x = -f;
    });
    clouds.forEach((m) => { m.position.x = m.userData.x0 + Math.sin(t * (0.025 + m.userData.k * 0.006) + m.userData.k) * 7; });
    reflMat.uniforms.uTime.value = t;
  }
  return { scene, camera, resize, update, dispose() { tex.dispose(); } };
}

function hexv(h) { return [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255]; }

register('bosphorus', { look: 'ink', default: 'day', variants: BOSPHORUS, make: bosphorus, clear: (P) => P.clear, grade: (P) => P.grade });
