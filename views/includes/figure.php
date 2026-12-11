<?php
/**
 * An anatomy figure in its plate: the cream card with a drawing border, "Fig. n" top left, a short
 * title top right, a hint bottom left and a note bottom right, as in the Anatomy kit's own plates
 * (dev/anatomy/), and a true caption under it. The figure itself is a static SVG in assets/anatomy/
 * (built by dev/anatomy/*.mjs), inlined so it is drawn in pencil as the reader scrolls (ui_anatomy_svg).
 *
 * ui_render_figure([
 *   'file'    => 'rack.svg',                   file under assets/anatomy/
 *   'width'   => 760, 'height' => 380,         the SVG's own viewBox size (reserves the box: no layout shift)
 *   'alt'     => '...',                        kept for callers; the SVG carries its own aria-label
 *   'draw'    => '',                           data-sk-draw mode: '' (with the scroll) or 'time'
 *   'fig'     => 'Fig. 1', 'title' => 'Control rack', 'hint' => 'Illustration', 'note' => 'RUN lamp lit',
 *   'caption' => '...',                        a true statement about the figure
 *   'class'   => 'fig--wide',                    optional modifier on the <figure>
 * ]);
 */
if (!function_exists('ui_anatomy_svg')) {
    /**
     * The figure file as inline SVG, ready to be drawn by assets/js/sketch.js: the file's own colour stylesheet is
     * dropped (assets/css/sketch-doodles.css draws it in graphite) and the pencil hatch patterns are added.
     * $draw is the data-sk-draw mode: '' draws with the scroll, 'time' draws once when seen.
     */
    function ui_anatomy_svg(string $file, string $draw = ''): string
    {
        static $cache = [];
        $key = $file . "\0" . $draw;
        if (isset($cache[$key])) {
            return $cache[$key];
        }
        $path = dirname(__DIR__, 2) . '/assets/anatomy/' . basename($file);
        $svg = is_file($path) ? (string)file_get_contents($path) : '';
        if ($svg === '' || strncmp($svg, '<svg', 4) !== 0) {
            return $cache[$key] = '';
        }
        $svg = preg_replace('#<style>.*?</style>#s', '', $svg, 1);
        $line = static fn(string $id, float $gap, bool $cross = false) =>
            '<pattern id="sk-hatch-' . $id . '" width="' . $gap . '" height="' . $gap . '" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">'
            . '<path d="M0 0H' . $gap . '"/>' . ($cross ? '<path d="M0 0V' . $gap . '"/>' : '')
            . '</pattern>';
        $defs = '<defs>' . $line('0', 1.9) . $line('1', 3) . $line('2', 5) . $line('d', 2.2, true) . '</defs>';
        $svg = preg_replace('#^<svg\b#', '<svg data-sk-draw="' . htmlspecialchars($draw, ENT_QUOTES) . '"', $svg, 1);
        return $cache[$key] = preg_replace('#(<svg\b[^>]*>)#', '$1' . $defs, $svg, 1);
    }
}

if (!function_exists('ui_render_figure')) {
    function ui_render_figure(array $o): void
    {
        $h = static fn($v) => htmlspecialchars((string)$v, ENT_QUOTES);
        $corner = static fn(string $name, ?string $text) => $text !== null && $text !== ''
            ? '<span class="fig-corner" data-corner="' . $name . '">' . htmlspecialchars($text, ENT_QUOTES) . '</span>'
            : '';
        ?>
<figure class="fig<?= !empty($o['class']) ? ' ' . $h($o['class']) : '' ?>">
    <div class="fig-plate">
        <div class="fig-stage">
            <?= ui_anatomy_svg((string)$o['file'], (string)($o['draw'] ?? '')) ?>
        </div>
        <?= $corner('fig', $o['fig'] ?? null) ?>
        <?= $corner('title', $o['title'] ?? null) ?>
        <?= $corner('hint', $o['hint'] ?? null) ?>
        <?= $corner('note', $o['note'] ?? null) ?>
    </div>
    <?php if (!empty($o['caption'])): ?>
    <figcaption class="fig-caption"><?= $h($o['caption']) ?></figcaption>
    <?php endif; ?>
</figure>
<?php
    }
}
