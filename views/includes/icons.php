<?php
/**
 * The site's icon set: one 24 px grid, 1.5 px ink outlines, round joins. Each glyph is a small drawn
 * object (a drawer cabinet, a bound notebook, a tea glass) rather than a line symbol: the body is a
 * flat fog-light fill (`.ic-f`) and one working or lit part is filled in birch gold (`.ic-a`), so the
 * marks sit in the same cel-shaded ink language as the illustrations. They replace the Unicode
 * characters the /more cards and the 404 page used as icons, which rendered from whichever fallback
 * font the visitor's system happened to pick.
 *
 * Usage: <?= ui_icon('archive') ?>   (decorative: aria-hidden; the card's heading names the link)
 * Styling lives in assets/css/blueprint.css (.ui-icon, .ic-f, .ic-a, .ic-dot).
 */
if (!function_exists('ui_icon_paths')) {
    function ui_icon_paths(): array
    {
        return array_map(static fn (string $paths): string => '<g stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' . $paths . '</g>', [
            // Project archive: a drawer cabinet with a gold label slot
            'archive' => '<rect class="ic-f" x="3.6" y="4.3" width="16.8" height="15.6" rx="1.9"/><path d="M3.8 11.9h16.4"/><rect class="ic-a" x="8.9" y="6.9" width="6.2" height="2.6" rx=".8"/><path d="M10.4 15.9h3.2"/><path d="M7.4 19.9v1.5M16.6 19.9v1.5"/>',
            // Journal: a bound notebook with its gold elastic band
            'journal' => '<rect class="ic-f" x="5.2" y="3.4" width="13.7" height="17.2" rx="1.7"/><path d="M8.5 3.6v16.8"/><path d="M10.3 8.2h4.4M10.3 11.4h3"/><rect class="ic-a" x="15.2" y="3.2" width="2" height="17.6" rx="1"/>',
            // YunoBot: a small radio-headed robot with a gold antenna bulb
            'bot' => '<path d="M12 8.4V5.6"/><circle class="ic-a" cx="12" cy="3.7" r="1.8"/><rect class="ic-f" x="5.7" y="8.2" width="12.6" height="9.6" rx="2.3"/><path d="M3.5 11.6h2.2M3.5 14.6h2.2M18.3 11.6h2.2M18.3 14.6h2.2"/><circle class="ic-dot" cx="9.4" cy="12.2" r=".8"/><circle class="ic-dot" cx="14.6" cy="12.2" r=".8"/><path d="M9.9 15.3h4.2"/>',
            // About & CV: a clipped ID card
            'profile' => '<rect class="ic-f" x="4.2" y="5.7" width="15.6" height="13" rx="2"/><rect class="ic-a" x="9.7" y="3.9" width="4.6" height="2.5" rx=".8"/><circle cx="9.2" cy="11" r="2"/><path d="M6.3 16.2c.6-2.2 1.8-3.2 3-3.2s2.4 1 3 3.2"/><path d="M14.5 10.3h3.1M14.5 13.6h2.2"/>',
            // Claim Splitter: one gold node branching into two
            'split' => '<circle class="ic-a" cx="5.8" cy="12" r="2.2"/><circle class="ic-f" cx="18.2" cy="6.8" r="2"/><circle class="ic-f" cx="18.2" cy="17.2" r="2"/><path d="M8 12h2.5c2.7 0 3.1-5.2 5.9-5.2M10.5 12c2.7 0 3.1 5.2 5.9 5.2"/>',
            // Chessko: a pawn with a gold collar
            'pawn' => '<circle class="ic-f" cx="12" cy="6.6" r="2.4"/><path class="ic-f" d="M10.7 12.4c0 2.6-1.5 4.3-2.8 6.2h8.2c-1.3-1.9-2.8-3.6-2.8-6.2z"/><rect class="ic-f" x="6.2" y="18.8" width="11.6" height="2.5" rx="1.1"/><path class="ic-a" d="M9.5 9.6h5l.5 2.6h-6z"/>',
            // Jello Shop: a Turkish tea glass with gold tea on its saucer
            'mug' => '<path class="ic-f" d="M8 5.8h8c-.6 2.6-1.2 4.2-1.6 5.7-.3 1.9-.6 4.1-.8 5.6h-3.2c-.2-1.5-.5-3.7-.8-5.6C9.2 10 8.6 8.4 8 5.8z"/><path class="ic-a" d="M10 10.3h4c-.2 1.9-.5 4.1-.7 6.1h-2.6c-.2-2-.5-4.2-.7-6.1z"/><ellipse class="ic-f" cx="12" cy="19.1" rx="6.8" ry="1.9"/>',
            // Post-Code: a terminal window with a gold cursor
            'code' => '<rect class="ic-f" x="3.4" y="4.6" width="17.2" height="14.6" rx="2.3"/><path d="M3.6 8.2h16.8"/><path d="M7 11.4l2.2 2.1L7 15.6"/><rect class="ic-a" x="10.6" y="11.6" width="2.6" height="3.6" rx=".7"/><path d="M14.8 15.2h3.2"/>',
            // Science Corner: three orbits round a gold nucleus
            'atom' => '<ellipse cx="12" cy="12" rx="8.9" ry="3.5"/><ellipse cx="12" cy="12" rx="8.9" ry="3.5" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="8.9" ry="3.5" transform="rotate(120 12 12)"/><circle class="ic-f" cx="20.1" cy="13.5" r="1.35"/><circle class="ic-f" cx="7.5" cy="4.6" r="1.25"/><circle class="ic-a" cx="12" cy="12" r="1.9"/>',
            // Music: level bars on a baseline, the tallest in birch
            'levels' => '<rect class="ic-f" x="4.8" y="11.4" width="2.9" height="8.4" rx="1.2"/><rect class="ic-f" x="9.2" y="6.4" width="2.9" height="13.4" rx="1.2"/><rect class="ic-a" x="13.6" y="9.2" width="2.9" height="10.6" rx="1.2"/><rect class="ic-f" x="18" y="13.2" width="2.9" height="6.6" rx="1.2"/><path d="M3.6 20.2h16.8"/>',
            // Comedy: a speech bubble with a gold grin
            'bubble' => '<path class="ic-f" d="M5.1 4.8h13.8a2.1 2.1 0 0 1 2.1 2.1v8a2.1 2.1 0 0 1-2.1 2.1h-6.3L8.3 20v-3H5.1A2.1 2.1 0 0 1 3 14.9v-8a2.1 2.1 0 0 1 2.1-2.1z"/><path class="ic-a" d="M8 10.4h8c-.3 2.2-1.9 3.4-4 3.4s-3.7-1.2-4-3.4z"/><circle class="ic-dot" cx="9" cy="8.4" r=".75"/><circle class="ic-dot" cx="15" cy="8.4" r=".75"/>',
            // Videos: a film frame with the gold play head
            'play' => '<rect class="ic-f" x="3.2" y="5" width="17.6" height="14" rx="2.4"/><path d="M6.4 5.2v13.6M17.6 5.2v13.6"/><path class="ic-a" d="M10 8.8v6.4l5.5-3.2z"/>',
            // Random Memories: a cassette with a gold label band
            'tape' => '<rect class="ic-f" x="3.2" y="5.6" width="17.6" height="12.8" rx="2.2"/><rect class="ic-a" x="6" y="7.5" width="12" height="3.1" rx="1"/><circle class="ic-f" cx="8.7" cy="14.8" r="1.9"/><circle class="ic-f" cx="15.3" cy="14.8" r="1.9"/><path d="M8.7 14.8h6.6"/><circle class="ic-dot" cx="8.7" cy="14.8" r=".6"/><circle class="ic-dot" cx="15.3" cy="14.8" r=".6"/>',
            // Downloads: a gold arrow into a tray
            'download' => '<path class="ic-f" d="M4.4 14.6v3a2 2 0 0 0 2 2h11.2a2 2 0 0 0 2-2v-3h-3.8v1h-7.2v-1z"/><path class="ic-a" d="M10 4.2h4v7.6h3.2L12 16.4 6.8 11.8H10z"/>',
            // 3D pages: a cube, its lit top in gold
            'cube' => '<path class="ic-f" d="M12 3.6 19.4 7.6v8.8L12 20.4 4.6 16.4V7.6z"/><path class="ic-a" d="M12 3.6 19.4 7.6 12 11.6 4.6 7.6z"/><path d="M4.6 7.6 12 11.6l7.4-4M12 11.6v8.8"/>',
            // The Book: a hardback with a gold ribbon
            'book' => '<rect class="ic-f" x="4.8" y="3.6" width="14.4" height="16.8" rx="1.8"/><path d="M7.6 3.8v16.4"/><path d="M9.9 8.4h3.6M9.9 11.4h2.6"/><path class="ic-a" d="M15.1 3.5h2.2v19.2l-1.1-1.4-1.1 1.4z"/>',
            // Home: a roof over a gold door
            'home' => '<rect class="ic-f" x="5.9" y="10.8" width="12.2" height="9.6" rx="1.3"/><path d="M4 11.8 12 4.3l8 7.5"/><rect class="ic-a" x="9.8" y="14.4" width="4.4" height="6"/>',
            'compass' => '<circle class="ic-f" cx="12" cy="12" r="8.5"/><path class="ic-a" d="m15.5 8.5-2 5-5 2 2-5z"/>',
            'video' => '<rect class="ic-f" x="3" y="6" width="13" height="12" rx="2"/><path class="ic-a" d="m16 10 5-3v10l-5-3z"/>',
            'music' => '<path d="M10 17V6l8-2v11"/><ellipse class="ic-f" cx="7.5" cy="17.5" rx="2.5" ry="1.5"/><ellipse class="ic-a" cx="15.5" cy="15.5" rx="2.5" ry="1.5"/><path d="m10 9 8-2"/>',
            'globe' => '<circle class="ic-f" cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c-3 3-4 6-4 9s1 6 4 9M12 3c3 3 4 6 4 9s-1 6-4 9"/><circle class="ic-a" cx="16.5" cy="7.5" r="1.5"/>',
            'mail' => '<rect class="ic-f" x="3" y="5.5" width="18" height="13" rx="2"/><path d="m4 7 8 6 8-6"/><path class="ic-a" d="m9.5 11 2.5 2 2.5-2"/>',
            'shuffle' => '<path d="M4 7h2c5 0 7 10 12 10h2M17 14l3 3-3 3M4 17h2c2 0 3.5-1.5 5-3.5M13 9.5C14.5 8 16 7 18 7h2M17 4l3 3-3 3"/><circle class="ic-a" cx="5" cy="7" r="1"/>',
            'spark' => '<path class="ic-a" d="M12 3c.8 5 2 6.2 7 7-5 .8-6.2 2-7 7-.8-5-2-6.2-7-7 5-.8 6.2-2 7-7z"/><path d="M19 16v4M17 18h4"/>',
            'chevron' => '<path class="ic-a" d="m9 5 7 7-7 7"/>',
            // Everything else: a 2x2 module grid with one lit cell
            'grid' => '<rect class="ic-f" x="3.8" y="3.8" width="7.2" height="7.2" rx="1.5"/><rect class="ic-f" x="13" y="3.8" width="7.2" height="7.2" rx="1.5"/><rect class="ic-f" x="3.8" y="13" width="7.2" height="7.2" rx="1.5"/><rect class="ic-a" x="13" y="13" width="7.2" height="7.2" rx="1.5"/>',
        ]);
    }
}

if (!function_exists('ui_icon')) {
    function ui_icon(string $name, string $class = ''): string
    {
        $icons = ui_icon_paths();
        if (!isset($icons[$name])) {
            return '';
        }
        $class = trim('ui-icon ' . preg_replace('/[^a-z0-9 _-]/i', '', $class));
        return '<svg class="' . $class . '" viewBox="0 0 24 24" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' . $icons[$name] . '</svg>';
    }
}
