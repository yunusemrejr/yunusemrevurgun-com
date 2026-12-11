# Sketchbook: the site's design system (since 2026-12-11)

The whole site is Yunus's working sketchbook. Every page is a sheet of paper drawn in graphite; the scenes from his world
(the studio on the knoll, the study with the CRT, the Bosphorus ferry, the snowbound station) are pencil drawings that
finish themselves as the reader scrolls and can still be turned by hand. Each page holds exactly one dab of watercolour.

## Rules that hold everywhere
- **Greyscale.** Every interface colour is a neutral grey (chroma 0). No tints, no gradients for mood, no glow.
- **One colour element per page:** the watercolour splash (`.sk-splash`, drawn by `assets/js/sketch.js`). Its pigment is
  `--pigment`, set per page in `variables.css` from `html[data-sheet]`. Nothing else on the page may use a hue: links,
  focus rings, the current nav item, errors and success messages stay graphite (they differ by words, icons and line
  style, never by colour).
- **Never restyled:** photographs, album/song banners, ebook covers, the portrait, video thumbnails, uploaded slop pages,
  the release promo (`.rl`, `.rl-*`, `assets/release/*`), the Jelloshop app body. No `filter`, no `mix-blend-mode`,
  no greyscale on `img`, `video`, `picture` or `.rl` subtrees.
- **Motion looks like drawing or writing:** strokes draw along their path (stroke-dashoffset), headings are written left to
  right (clip-path), hatching fills in. Nothing slides, bounces, fades in from below or pulses. `prefers-reduced-motion`
  shows everything finished at once.

## Tokens (assets/css/variables.css)
Paper and graphite, white pages by day and dawn, black pages at night (`html[data-light="night"]`):

| role | day / dawn | night |
| --- | --- | --- |
| `--sk-paper` page | `#F2F2F2` | `#171717` |
| `--sk-sheet` raised sheet | `#FAFAFA` | `#1F1F1F` |
| `--sk-graphite` ink, outlines, text | `#1F1F1F` | `#ECECEC` |
| `--sk-pencil` secondary text | `#4A4A4A` | `#BDBDBD` |
| `--sk-lead` tertiary text, meta | `#666666` | `#9A9A9A` |
| `--sk-rule` faint lines, hatching | `rgba(31,31,31,.18)` | `rgba(236,236,236,.2)` |
| `--sk-smudge` hover fill, tape | `rgba(31,31,31,.06)` | `rgba(236,236,236,.07)` |

All legacy role tokens (`--color-ink`, `--color-text-*`, `--color-bg-*`, `--color-accent*`, `--color-action*`, `--color-fog*`,
`--color-lit*`, `--color-success/warning/danger/info*`, `--shadow-*`) are mapped onto these greys, so older sheets render
greyscale. New CSS uses the `--sk-*` tokens only.

Pigments (one per page, `--pigment`): vermilion `#E0442E`, ultramarine `#2C49C4`, cadmium yellow `#F2B400`, sap green `#4B8A2C`,
cerulean `#1F8BD0`, alizarin `#C21F45`, quinacridone magenta `#B0307E`, viridian `#0F8A6C`, cadmium orange `#EE7A14`,
cobalt violet `#7A3FB0`, cobalt teal `#13999A`.

## Type
- `--sk-hand`: **Shantell Sans** (variable wght 300–800, `INFM` informality 0–100), the hand lettering. Headings, nav, buttons,
  labels, captions, margin notes. Headings `wght 640, INFM 60`; UI labels `wght 520, INFM 30`; margin notes `wght 420, INFM 100`.
- `--sk-text`: **Atkinson Hyperlegible Next**, body copy and long reading, small labels under 14px, tables, forms.
- No monospace outside real code.
- Scale (rem): 0.8125 / 0.9375 / 1.0625 body / 1.25 / 1.5 / 2 / 2.75 / clamp(2.6rem, 6vw, 4.6rem) display.

## Drawn parts (assets/js/sketch.js, assets/css/sketch.css)
- **Rough outline:** any element matching the runtime's list (buttons, cards, panels, list rows, inputs' wrappers) or carrying
  `data-sk` gets an absolutely positioned `<svg class="sk-line" aria-hidden="true">` with a double-stroke hand-drawn
  rectangle; its own border is then hidden (`.sk-on`). `data-sk="hatch"` adds a hatched shadow strip (bottom-right) that
  draws after the outline. `data-sk="none"` opts out.
- **Scroll drawing:** an `svg` (or any element containing `path, line, polyline, circle, ellipse, rect, polygon`) with
  `data-sk-draw` is drawn stroke by stroke (outline first, in document order) as it crosses the viewport: progress 0 when its
  top meets the bottom 10% of the screen, 1 when its centre reaches 45% from the top. `data-sk-draw="time"` draws once over
  ~1.4 s when it enters instead of following the scroll. Fills (hatching groups) should be strokes too, not solid fills.
- **Headings** (`h1`, `h2`, `.ui-section-title`, `[data-sk-write]`) are written left to right when they enter.
- **Splash** (`.sk-splash`): one per page, behind the first word of the element marked `data-splash`, else the first `h1`.
  It blooms (clip-path circle grows) once the heading is written. Pages that need it elsewhere put `data-splash` on that element.
- **Current nav item:** a pencil ellipse drawn around it (graphite).
- **Hatched shadow** replaces every hard/soft shadow: diagonal 45° pencil lines, 1px, 5px apart, offset 6px.
- **Tape:** `.sk-tape` (or the photo-frame rule in sketch.css) puts a translucent grey strip of masking tape over a corner of a
  photo frame. The photo itself is untouched.

## Pencil scenes (assets/scenes)
The post pass in `ink.js` turns the cel-shaded render into graphite: edges from a Sobel pass over luminance and depth-free
colour bands, three hatch layers by tone (45°, -45°, 15°), paper tooth, a 4 Hz line boil. `uDraw` (0..1) reveals it:
outlines first (0–0.45), then hatch layers light to dark (0.35–1). Night inverts to white pencil on black paper. Posters are
rendered at `uDraw = 0.62`; the live canvas starts there and scroll completes it to 1 by the time the band has scrolled
40% out of view. Drag to look stays.
