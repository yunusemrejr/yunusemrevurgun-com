// Dev only. Renders the scene posters shown before a live ink scene loads:
//   assets/scenes/posters/<family>-<variant>-wide.webp   1600x900
//   assets/scenes/posters/<family>-<variant>-tall.webp   900x1440
//
//   node dev/scenes/posters.cjs                       every family and variant (from ink.js + scenes.js)
//   node dev/scenes/posters.cjs house                 every variant of house
//   node dev/scenes/posters.cjs house:golden lookout  one variant, then every variant of lookout
//   node dev/scenes/posters.cjs --base http://127.0.0.1:8840 --out /tmp/posters --max-kb 160 --quality 80
//
// Without --base it serves the repo root with python3 -m http.server on a free port (never 8817) and stops it at exit.
// Each shot is mounted through dev/scenes/preview.html?poster=1 with reduced motion emulated, so it is the scene's
// first frame. Headless Chrome runs on the GPU; each WebP is re-shot at a lower quality until it fits --max-kb.
const puppeteer = (() => {
  try { return require('puppeteer-core'); }
  catch (e) { return require('/home/yemre/node_modules/puppeteer-core'); }
})();
const fs = require('fs');
const path = require('path');
const net = require('net');
const { spawn } = require('child_process');

const ROOT = path.join(__dirname, '..', '..');
const argv = process.argv.slice(2);
const OPTIONS = new Set(['base', 'out', 'max-kb', 'quality', 'chrome']);

function opt(name, fallback) {
  const i = argv.indexOf('--' + name);
  return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : fallback;
}
const only = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && OPTIONS.has(argv[i - 1].replace(/^--/, ''))));

const OUT = path.resolve(opt('out', path.join(ROOT, 'assets', 'scenes', 'posters')));
const MAX_KB = Math.max(8, +opt('max-kb', 160));
const START_QUALITY = Math.min(100, Math.max(1, +opt('quality', 80)));
const CHROME = opt('chrome', '/usr/bin/google-chrome');
const SIZES = [['wide', 1600, 900], ['tall', 900, 1440]];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let server = null;
function stopServer() {
  if (!server) return;
  try { server.kill('SIGTERM'); } catch (e) {}
  server = null;
}
process.on('exit', stopServer);
process.on('SIGINT', () => { stopServer(); process.exit(130); });
process.on('SIGTERM', () => { stopServer(); process.exit(143); });

function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => {
      const port = s.address().port;
      s.close(() => resolve(port));
    });
  });
}

async function waitForServer(url) {
  for (let i = 0; i < 100; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch (e) {}
    await sleep(100);
  }
  throw new Error('the local server did not answer at ' + url);
}

async function serveRepo() {
  let port;
  do { port = await freePort(); } while (port === 8817);
  server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  server.once('error', (e) => console.error('python3 -m http.server:', e.message));
  const base = 'http://127.0.0.1:' + port;
  await waitForServer(base + '/robots.txt');
  return base;
}

function supportedFamilies() {
  try {
    const src = fs.readFileSync(path.join(ROOT, 'assets', 'scenes', 'scenes.js'), 'utf8');
    const list = (re) => { const m = src.match(re); return m ? m[1].split(',').map((s) => s.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean) : []; };
    const names = [...list(/const\s+INK\s*=\s*\[([^\]]*)\]/), ...list(/const\s+MODULES\s*=\s*\[([^\]]*)\]/)];
    return names.length ? names : null;
  } catch (e) {
    return null;
  }
}

async function discover(page, base) {
  const mods = (supportedFamilies() || []);
  return page.evaluate(async (inkUrl, mods) => {
    const ink = await import(inkUrl);
    globalThis.YE_INK = ink;
    for (const name of mods) {
      if (!ink.FAMILIES[name]) { try { await import(new URL('families/' + name + '.js', inkUrl).href); } catch (e) { /* not written yet */ } }
    }
    const out = {};
    Object.keys(ink.FAMILIES).forEach((name) => { out[name] = Object.keys(ink.FAMILIES[name].variants || {}); });
    return out;
  }, new URL('assets/scenes/ink.js', base.replace(/\/?$/, '/')).href, mods);
}

function buildJobs(all) {
  const wanted = supportedFamilies();
  const families = Object.keys(all).filter((f) => !wanted || wanted.includes(f));
  const jobs = [];
  const seen = new Set();
  const add = (family, variant) => {
    const key = family + ':' + variant;
    if (seen.has(key)) return;
    seen.add(key);
    jobs.push({ family, variant });
  };

  if (!only.length) {
    families.forEach((family) => all[family].forEach((variant) => add(family, variant)));
    return jobs;
  }

  for (const pick of only) {
    const [family, variant] = pick.split(':');
    if (!families.includes(family)) {
      throw new Error('family "' + family + '" is not mountable; scenes.js INK has: ' + families.join(', ')
        + (all[family] ? ' (ink.js has it: add it to INK in scenes.js)' : ''));
    }
    if (variant) {
      if (!all[family].includes(variant)) {
        throw new Error('unknown variant "' + family + ':' + variant + '"; available: ' + all[family].join(', '));
      }
      add(family, variant);
    } else {
      all[family].forEach((v) => add(family, v));
    }
  }
  return jobs;
}

function qualities() {
  const list = [];
  for (let q = START_QUALITY; q > 1; q -= 6) list.push(q);
  list.push(1);
  return list;
}

async function render(page, base, job) {
  const { family, variant } = job;
  for (const [tag, width, height] of SIZES) {
    const errors = [];
    const onConsole = (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); };
    const onError = (e) => errors.push('pageerror: ' + e.message);
    page.on('console', onConsole);
    page.on('pageerror', onError);

    try {
      await page.setViewport({ width, height, deviceScaleFactor: 1 });
      await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
      const url = base + '/dev/scenes/preview.html?scene=' + encodeURIComponent(family)
        + '&variant=' + encodeURIComponent(variant) + '&w=' + width + '&h=' + height + '&poster=1&draw=0.62';
      await page.goto(url, { waitUntil: 'load', timeout: 30000 });
      await page.waitForFunction(() => window.__scenePoster && window.__scenePoster.ready === true, { timeout: 30000, polling: 100 });

      const status = await page.evaluate(() => window.__scenePoster);
      const fallback = status.fallback || (status.result && status.result.fallback);
      if (status.error) throw new Error('preview: ' + status.error);
      if (fallback) throw new Error('scene fell back: ' + fallback);

      await sleep(120);
      let buf = null, used = null;
      for (const q of qualities()) {
        buf = await page.screenshot({ type: 'webp', quality: q, clip: { x: 0, y: 0, width, height }, captureBeyondViewport: false });
        used = q;
        if (buf.length < MAX_KB * 1000) break;
      }

      const file = path.join(OUT, family + '-' + variant + '-' + tag + '.webp');
      fs.writeFileSync(file, buf);
      const size = (buf.length / 1000).toFixed(1);
      const stats = status.stats || {};
      console.log(path.relative(ROOT, file) + '  ' + size + ' KB  q' + used
        + '  ' + family + '/' + variant + ' ' + width + 'x' + height
        + (stats.median ? '  median ' + stats.median.toFixed(1) + ' ms' : ''));
      if (buf.length >= MAX_KB * 1000) {
        console.error('  over budget: ' + size + ' KB > ' + MAX_KB + ' KB at q' + used);
        process.exitCode = 1;
      }
      if (errors.length) {
        errors.forEach((e) => console.error('  ' + family + '-' + variant + '-' + tag + ' ' + e));
        process.exitCode = 1;
      }
    } catch (e) {
      console.error(family + '-' + variant + '-' + tag + ': ' + e.message);
      if (errors.length) errors.forEach((x) => console.error('  ' + x));
      process.exitCode = 1;
    } finally {
      page.off('console', onConsole);
      page.off('pageerror', onError);
    }
  }
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const base = (opt('base', '') || await serveRepo()).replace(/\/+$/, '');
  console.log('serving ' + base);

  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    args: ['--no-sandbox', '--use-gl=angle', '--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars', '--disable-dev-shm-usage']
  });

  try {
    const probe = await browser.newPage();
    await probe.goto(base + '/robots.txt', { waitUntil: 'load' });
    const renderer = await probe.evaluate(() => {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      if (!gl) return 'no webgl';
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    });
    console.log('webgl renderer: ' + renderer);
    if (/no webgl|swiftshader|llvmpipe|software/i.test(renderer)) {
      throw new Error('GPU WebGL unavailable: ' + renderer);
    }
    const all = await discover(probe, base);
    await probe.close();

    const jobs = buildJobs(all);
    if (!jobs.length) {
      console.error('nothing to render');
      process.exitCode = 1;
      return;
    }
    console.log(jobs.length + ' scene(s), ' + (jobs.length * SIZES.length) + ' images');

    const page = await browser.newPage();
    for (const job of jobs) await render(page, base, job);
    await page.close();
  } finally {
    await browser.close();
    stopServer();
  }
})().catch((e) => {
  console.error(e);
  stopServer();
  process.exit(1);
});
