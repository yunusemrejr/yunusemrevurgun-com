/* Slims a figure for inlining (views/includes/figure.php, assets/css/sketch-doodles.css):
 * drops what the pencil skin never shows (the colour stylesheet, halo and glow, the lighter shade tones, the bevels and faint creases, tops that equal
 * the sheet), merges neighbouring loose lines and rewrites every path as relative
 * moves at one decimal. The skin paints darkest shade tone with a hatch pattern and a lit solid's top and sides cross-hatched. */
const num = (n) => {
  const t = (Math.round(n * 10) / 10).toString();
  return t.replace(/^(-?)0\./, '$1.');
};
/* Ramer-Douglas-Peucker: drops points that lie within `tol` of the line between their neighbours */
function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const [ax, ay] = pts[0], [bx, by] = pts[pts.length - 1], len = Math.hypot(bx - ax, by - ay);
  let far = 0, at = -1;
  for (let i = 1; i < pts.length - 1; i++) {
    const dist = len ? Math.abs((bx - ax) * (ay - pts[i][1]) - (ax - pts[i][0]) * (by - ay)) / len : Math.hypot(pts[i][0] - ax, pts[i][1] - ay);
    if (dist > far) { far = dist; at = i; }
  }
  if (far <= tol) return [pts[0], pts[pts.length - 1]];
  return simplify(pts.slice(0, at + 1), tol).slice(0, -1).concat(simplify(pts.slice(at), tol));
}
function compact(d, tol) {
  const subs = [];
  for (const m of d.matchAll(/M([^MZ]*)(Z?)/g)) {
    const n = m[1].match(/-?\d*\.?\d+/g).map(Number), pts = [];
    for (let i = 0; i < n.length; i += 2) pts.push([n[i], n[i + 1]]);
    subs.push({ pts: simplify(pts, tol), closed: m[2] === 'Z' });
  }
  let out = '', x = 0, y = 0;
  for (const { pts, closed } of subs) {
    const r = (v) => Math.round(v * 10) / 10;
    out += out ? 'm' + num(r(pts[0][0]) - x) + ' ' + num(r(pts[0][1]) - y) : 'M' + num(r(pts[0][0])) + ' ' + num(r(pts[0][1]));
    x = r(pts[0][0]); y = r(pts[0][1]);
    const sx = x, sy = y;
    for (let i = 1; i < pts.length; i++) {
      const nx = r(pts[i][0]), ny = r(pts[i][1]), dx = r(nx - x), dy = r(ny - y);
      if (dx === 0 && dy === 0) continue;
      out += dy === 0 ? 'h' + num(dx) : dx === 0 ? 'v' + num(dy) : 'l' + num(dx) + ' ' + num(dy);
      x = nx; y = ny;
    }
    if (closed) { out += 'z'; x = sx; y = sy; }
  }
  return out.replace(/ -/g, '-').replace(/(\.\d) (\.)/g, '$1$2');
}
export function slim(svg) {
  let s = svg.replace(/<style>[\s\S]*?<\/style>/, '')
    .replace(/<path class="iso-halo"[^>]*\/>/g, '')
    .replace(/<path class="rk-glow[^"]*"[^>]*\/>/g, '')
    .replace(/<path class="iso-shade" data-shade="[123]"[^>]*\/>/g, '')
    .replace(/<path class="iso-line iso-(?:crease|bevel)" data-tone="faint"[^>]*\/>/g, '')
    .replace(/<path class="iso-line iso-bevel"[^>]*\/>/g, '');
  const parts = s.split(/(<g class="iso-solid[^>]*>[\s\S]*?<\/g>)/);
  s = parts.map((part) => {
    if (!part.startsWith('<g class="iso-solid')) return part;
    const lit = / data-lit=""/.test(part.slice(0, part.indexOf('>')));
    if (!lit) part = part.replace(/<path class="iso-top"[^>]*\/>/g, '');
    return part;
  }).join('');
  // fills and hatching only mask and shade, so they take a coarser tolerance than the drawn lines
  s = s.replace(/<path class="([^"]*)"([^>]*?) d="([^"]+)"/g, (m, c, rest, d) =>
    `<path class="${c}"${rest} d="${compact(d, /^iso-(fill|shade|top)\b/.test(c) ? 1.0 : 0.6)}"`)
    .replace(/ data-seamless=""/g, '');
  // screws and punch holes: one round-capped path of zero-length strokes per group
  s = s.replace(/<g class="iso-dots" data-tone="(\w+)">((?:<circle [^>]*\/>)+)<\/g>/g, (m, tone, dots) =>
    `<path class="iso-dot" data-tone="${tone}" d="${[...dots.matchAll(/cx="([\d.]+)" cy="([\d.]+)"/g)].map((c) => `M${c[1]} ${c[2]}h0`).join('')}"/>`);
  // neighbouring loose lines of one tone are one pencil stroke group
  return s.replace(/(<path class="iso-line" data-tone="(\w+)") d="([^"]+)"\/>(?:<path class="iso-line" data-tone="\2" d="([^"]+)"\/>)+/g,
    (run, head, tone) => `${head} d="${[...run.matchAll(/ d="([^"]+)"/g)].map((m) => m[1]).join('')}"/>`);
}
