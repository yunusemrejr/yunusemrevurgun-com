<?php
/**
 * Painted 3D scenes at the top of the main pages (assets/scenes/, drawn by ink.js in the
 * cel-shaded ink look shared with fixmint).
 *
 * Four places, each in three lights: the studio on the knoll above the fog (lookout), the study
 * with the CRT (study), a ferry on the Bosphorus (bosphorus), and a snowbound fuel stop (station) that
 * stands in for any of them about one visit in four. The light follows the clock in
 * Istanbul: dawn 06-10 and 17-19, day 10-17, night otherwise.
 *
 * The server renders the poster for that light, so the page paints a finished picture at once;
 * assets/js/scenes-boot.js replaces it with the live canvas when the band is on screen, WebGL works
 * and the visitor has not asked for reduced motion. Posters come from dev/scenes/posters.cjs.
 */

if (!function_exists('ui_scene_clock_light')) {
    /** The light of the clock in Istanbul: day 10-17, dawn 06-10 and 17-19, night otherwise. */
    function ui_scene_clock_light(): string
    {
        $hour = (int) (new DateTimeImmutable('now', new DateTimeZone('Europe/Istanbul')))->format('G');
        if ($hour >= 10 && $hour < 17) return 'day';
        if (($hour >= 6 && $hour < 10) || ($hour >= 17 && $hour < 19)) return 'dawn';
        return 'night';
    }
}

if (!function_exists('ui_light_choice')) {
    /** The light the visitor chose with the header switch (cookie yev_light), or null while they follow the clock. */
    function ui_light_choice(): ?string
    {
        $choice = $_COOKIE['yev_light'] ?? null;
        return is_string($choice) && in_array($choice, ['dawn', 'day', 'night'], true) ? $choice : null;
    }
}

if (!function_exists('ui_scene_daypart')) {
    /** The light every page and scene is drawn in: the visitor's choice, else Istanbul's clock. */
    function ui_scene_daypart(): string
    {
        return ui_light_choice() ?? ui_scene_clock_light();
    }
}

if (!function_exists('ui_scene_families')) {
    function ui_scene_families(): array
    {
        return [
            'lookout' => 'Illustration: a small timber studio on a grassy knoll above a sea of fog, a stand of pines behind it and one birch gone gold.',
            'study' => 'Illustration: a study with a beige CRT showing code, shelves of C++ and machine-learning books, a desk lamp and a window onto the pines.',
            'bosphorus' => 'Illustration: an Istanbul ferry crossing the Bosphorus with gulls in its wake and the domes and minarets of the old city on the far shore.',
            'station' => 'Illustration: a small fuel stop in a snowstorm, two red pumps before a blue and white service garage with a Turkish flag over the door, bare trees in the fog.',
        ];
    }
}

if (!function_exists('ui_scene_for_page')) {
    /** The scene family for a first path segment, or null for pages that open on plain paper. */
    function ui_scene_for_page(string $segment): ?string
    {
        static $map = [
            'home' => 'lookout', 'more' => 'lookout', 'downloads' => 'lookout',
            'about' => 'study', 'contact' => 'study', 'blog' => 'study', 'updates' => 'study',
            'rmrp' => 'study', 'portfolio' => 'study', 'papers' => 'study',
            'travel' => 'bosphorus', 'gallery' => 'bosphorus', 'videos' => 'bosphorus', 'music' => 'bosphorus',
        ];
        return $map[$segment] ?? null;
    }
}

if (!function_exists('ui_scene_pick')) {
    /**
     * The family a page actually shows: now and then the snowbound station stands in for the page's own scene,
     * the home masthead included. Pages are not cached at the edge, so each visit draws again.
     */
    function ui_scene_pick(string $family): string
    {
        if ($family !== 'station' && is_file(dirname(__DIR__, 2) . '/assets/scenes/posters/station-day-wide.webp')
            && random_int(1, 4) === 1) {
            return 'station';
        }
        return $family;
    }
}

if (!function_exists('ui_scene_poster')) {
    /** Versioned poster URL, or null when the file is missing (a missing poster drops the band, never breaks the page). */
    function ui_scene_poster(string $family, string $variant, string $shape): ?string
    {
        $file = $family . '-' . $variant . '-' . $shape . '.webp';
        $path = dirname(__DIR__, 2) . '/assets/scenes/posters/' . $file;
        if (!is_file($path)) return null;
        return FULL_BASE_PATH . 'assets/scenes/posters/' . $file . '?v=' . filemtime($path);
    }
}

if (!function_exists('ui_render_scene')) {
    /**
     * One scene figure. $class adds the layout (ui-scene-band for inner pages, ui-scene-hero for
     * the home masthead). The tall poster is offered to portrait screens only when $tall is true.
     */
    function ui_render_scene(string $family, string $class, bool $tall = false, bool $eager = true): bool
    {
        $families = ui_scene_families();
        if (!isset($families[$family])) return false;
        $family = ui_scene_pick($family);
        $variant = ui_scene_daypart();
        $wide = ui_scene_poster($family, $variant, 'wide');
        if ($wide === null) return false;
        $tallSrc = $tall ? ui_scene_poster($family, $variant, 'tall') : null;
        ?>
<figure class="ui-scene <?= htmlspecialchars($class) ?>" data-scene="<?= $family ?>" data-variant="<?= $variant ?>" data-light="<?= $variant ?>">
    <picture>
        <?php if ($tallSrc !== null): ?><source media="(max-aspect-ratio: 4/5)" srcset="<?= $tallSrc ?>" width="900" height="1440"><?php endif; ?>
        <img class="scene-poster" src="<?= $wide ?>" width="1600" height="900" alt="<?= htmlspecialchars($families[$family]) ?>" decoding="async"<?= $eager ? ' fetchpriority="high"' : ' loading="lazy"' ?>>
    </picture>
</figure>
<?php
        return true;
    }
}

if (!function_exists('ui_render_scene_band')) {
    /** The band under the navbar on the pages that have a scene; nothing elsewhere. */
    function ui_render_scene_band(): void
    {
        $path = strtolower(trim(parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH) ?? '', '/'));
        $base = strtolower(trim(parse_url(FULL_BASE_PATH, PHP_URL_PATH) ?? '', '/'));
        if ($base !== '' && str_starts_with($path, $base)) $path = trim(substr($path, strlen($base)), '/');
        $segments = explode('/', $path);
        // Only the section's own index page gets the band: /blog yes, /blog/<slug> no.
        if (count(array_filter($segments, 'strlen')) > 1) return;
        $family = ui_scene_for_page($segments[0] === '' ? 'home' : $segments[0]);
        if ($family !== null) ui_render_scene($family, 'ui-scene-band');
    }
}

if (!function_exists('ui_scene_boot_script')) {
    function ui_scene_boot_script(): void
    {
        $file = dirname(__DIR__, 2) . '/assets/js/scenes-boot.js';
        if (!is_file($file)) return;
        // One version for the boot script and every scene module it pulls in (it passes ?v= on to scenes.js).
        $v = filemtime($file);
        foreach (array_merge(glob(dirname(__DIR__, 2) . '/assets/scenes/*.js') ?: [], glob(dirname(__DIR__, 2) . '/assets/scenes/families/*.js') ?: []) as $js) {
            $v = max($v, (int) filemtime($js));
        }
        echo '<script data-cfasync="false" defer src="' . FULL_BASE_PATH . 'assets/js/scenes-boot.js?v=' . $v . '"></script>' . "\n";
    }
}
