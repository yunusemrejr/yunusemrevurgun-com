<?php
declare(strict_types=1);

/*
 * Release spotlight: the card, strip and pop-up for the current single.
 * The same file ships on musics.name, yunusemrevurgun.com and fixmint.cc
 * (canonical copy: musics.name/lib; copy it out with .yctools/release-sync.py).
 *
 * Store links come from two places: the committed JSON (checked by hand) and the
 * state file bin/release-watch.php writes outside the web roots. Committed links
 * win, "blocked" beats both, and every URL must pass its store's host list.
 */

const RL_STORES = [
    'spotify'      => ['Spotify',       ['open.spotify.com'],                    'spotify'],
    'applemusic'   => ['Apple Music',   ['music.apple.com'],                     'apple'],
    'youtubemusic' => ['YouTube Music', ['music.youtube.com'],                   'ytmusic'],
    'amazonmusic'  => ['Amazon Music',  ['music.amazon.com'],                    'amazon'],
    'youtube'      => ['YouTube',       ['www.youtube.com', 'youtu.be'],         'youtube'],
    'deezer'       => ['Deezer',        ['www.deezer.com'],                      'deezer'],
    'tidal'        => ['TIDAL',         ['tidal.com', 'listen.tidal.com'],       'tidal'],
    'pandora'      => ['Pandora',       ['www.pandora.com', 'pandora.com'],      'wave'],
    'iheartradio'  => ['iHeartRadio',   ['www.iheart.com'],                      'wave'],
    'soundcloud'   => ['SoundCloud',    ['soundcloud.com'],                      'wave'],
    'audiomack'    => ['Audiomack',     ['audiomack.com'],                       'wave'],
    'anghami'      => ['Anghami',       ['play.anghami.com'],                    'wave'],
    'boomplay'     => ['Boomplay',      ['www.boomplay.com'],                    'wave'],
    'kkbox'        => ['KKBOX',         ['www.kkbox.com'],                       'wave'],
    'netease'      => ['NetEase Music', ['music.163.com'],                       'wave'],
    'jiosaavn'     => ['JioSaavn',      ['www.jiosaavn.com'],                    'wave'],
    'napster'      => ['Napster',       ['play.napster.com', 'web.napster.com'], 'wave'],
];

const RL_STRINGS = [
    'out_now'     => 'Out now',
    'byline'      => 'The new single by Y.E.V',
    'date'        => '4 December 2026',
    'listen'      => 'Listen',
    'listen_on'   => 'Listen on %s',
    'more'        => 'More stores are on the way.',
    'play'        => 'Play 30-second preview',
    'pause'       => 'Pause preview',
    'play_short'  => 'Hear 30 seconds',
    'pause_short' => 'Pause',
    'unavailable' => 'Preview unavailable',
    'close'       => 'Close',
    'hide'        => 'Hide this banner',
    'strip'       => 'Out now: %s, the new single by Y.E.V',
    'cover_alt'   => 'Cover art: a lone figure faces a cracked slab splitting with light between dark towers',
    'stores_label'=> 'Where to listen',
];

/**
 * @param array{data?:string,dir?:string,url?:string,status?:string,strings?:array<string,string>} $set
 * data: JSON path. dir/url: asset folder on disk and in the browser. status: live-links endpoint.
 */
function rl_config(array $set = []): array
{
    static $config = ['data' => '', 'dir' => '', 'url' => '/assets/release', 'status' => '', 'strings' => []];
    if ($set !== []) {
        $config = array_replace($config, $set);
    }
    return $config;
}

function rl_e(string $value): string
{
    return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function rl_s(string $key): string
{
    return rl_config()['strings'][$key] ?? RL_STRINGS[$key] ?? '';
}

function rl_valid_url(string $store, mixed $url): bool
{
    if (!isset(RL_STORES[$store]) || !is_string($url) || strlen($url) > 400 || preg_match('/[\x00-\x20"<>\\\\]/', $url)) {
        return false;
    }
    $parts = parse_url($url);
    return is_array($parts)
        && ($parts['scheme'] ?? '') === 'https'
        && !isset($parts['user']) && !isset($parts['pass']) && !isset($parts['port'])
        && in_array(strtolower($parts['host'] ?? ''), RL_STORES[$store][1], true);
}

function rl_read_json(string $file): array
{
    if (!@is_file($file)) {
        return [];
    }
    $data = json_decode((string) @file_get_contents($file), true);
    return is_array($data) ? $data : [];
}

/** The folder the checker writes to: RELEASE_STATE_DIR, else the nearest "release-watch" above this file. */
function rl_state_dir(): string
{
    $env = getenv('RELEASE_STATE_DIR');
    if (is_string($env) && $env !== '') {
        return rtrim($env, '/');
    }
    $dir = __DIR__;
    for ($i = 0; $i < 5; $i++) {
        $dir = dirname($dir);
        if (@is_dir($dir . '/release-watch')) {
            return $dir . '/release-watch';
        }
    }
    return '';
}

/** The release with its verified store links merged in, in display order. Empty when the data file is missing. */
function rl_release(): array
{
    static $cache = [];
    $file = rl_config()['data'];
    if (isset($cache[$file])) {
        return $cache[$file];
    }
    $release = rl_read_json($file);
    if (empty($release['slug']) || empty($release['title'])) {
        return $cache[$file] = [];
    }
    $state = [];
    $dir = rl_state_dir();
    if ($dir !== '' && preg_match('/^[a-z0-9-]+$/', (string) $release['slug'])) {
        $state = rl_read_json($dir . '/' . $release['slug'] . '.json')['stores'] ?? [];
    }
    $blocked = (array) ($release['blocked'] ?? []);
    $links = [];
    foreach (array_keys(RL_STORES) as $store) {
        foreach ([$release['stores'][$store] ?? null, $state[$store]['url'] ?? null] as $url) {
            if (rl_valid_url($store, $url) && !in_array($url, $blocked, true) && !in_array($store, $blocked, true)) {
                $links[$store] = $url;
                break;
            }
        }
    }
    $release['links'] = $links;
    return $cache[$file] = $release;
}

/** True while the strip, pop-up and front-page card should run. */
function rl_active(): bool
{
    $release = rl_release();
    return $release !== [] && date('Y-m-d') <= (string) ($release['promote_until'] ?? '');
}

function rl_asset(string $name): string
{
    $config = rl_config();
    $time = @filemtime($config['dir'] . '/' . $name);
    return $config['url'] . '/' . $name . ($time ? '?v=' . $time : '');
}

/** Stylesheet and script; print once, in the head or before </body>. */
function rl_head(): string
{
    if (rl_release() === []) {
        return '';
    }
    return '<link rel="stylesheet" href="' . rl_e(rl_asset('release.css')) . '">'
        . '<script src="' . rl_e(rl_asset('release.js')) . '" defer></script>';
}

function rl_icon(string $name): string
{
    $paths = [
        'spotify' => '<path d="M12 1.5a10.5 10.5 0 1 0 0 21 10.5 10.5 0 0 0 0-21Zm4.8 15.2a.7.7 0 0 1-.95.22c-2.6-1.58-5.86-1.93-9.7-1.06a.7.7 0 0 1-.3-1.36c4.2-.96 7.82-.54 10.73 1.24.33.2.43.63.22.96Zm1.28-2.86a.86.86 0 0 1-1.18.28c-2.97-1.83-7.5-2.36-11.01-1.29a.86.86 0 1 1-.5-1.65c4.01-1.22 9-.63 12.41 1.47.4.25.53.78.28 1.19Zm.11-2.97C14.63 8.76 8.75 8.57 5.35 9.6a1.03 1.03 0 1 1-.6-1.98c3.9-1.18 10.4-.95 14.5 1.48a1.03 1.03 0 0 1-1.06 1.77Z"/>',
        'apple' => '<path d="M19.5 2.6v14.1c0 1.9-1.6 3.2-3.4 3.2-1.5 0-2.7-1-2.7-2.4 0-1.6 1.4-2.4 3.2-2.7l1.1-.2V7.1l-8 1.7v10.1c0 1.9-1.6 3.2-3.4 3.2-1.5 0-2.7-1-2.7-2.4 0-1.6 1.4-2.4 3.2-2.7l1.1-.2V5.3c0-.5.3-.9.8-1l9.6-2.1c.7-.2 1.2.2 1.2.4Z"/>',
        'ytmusic' => '<path fill-rule="evenodd" d="M12 1.5a10.5 10.5 0 1 1 0 21 10.5 10.5 0 0 1 0-21Zm0 4.6a5.9 5.9 0 1 0 0 11.8 5.9 5.9 0 0 0 0-11.8Zm0 1.1a4.8 4.8 0 1 1 0 9.6 4.8 4.8 0 0 1 0-9.6Zm-1.7 2.2v5.2l4.4-2.6-4.4-2.6Z"/>',
        'youtube' => '<path fill-rule="evenodd" d="M12 4.6c4.4 0 7.4.2 8.6.5 1 .3 1.7 1 2 2 .3 1.1.4 2.8.4 4.9s-.1 3.8-.4 4.9c-.3 1-1 1.700-2 2-1.200.3-4.2.5-8.6.5s-7.4-.2-8.6-.5c-1-.3-1.7-1-2-2C1.100 15.800 1 14.100 1 12s.1-3.8.4-4.9c.3-1 1-1.700 2-2 1.200-.3 4.200-.5 8.600-.5ZM9.800 8.600v6.8L15.700 12 9.800 8.600Z"/>',
        'amazon' => '<path d="M15.600 2.5v8.9a2.9 2.9 0 1 1-1.7-2.6V5.200L10 6.100v6.8a2.9 2.9 0 1 1-1.7-2.6V4.300l7.3-1.8ZM2.2 16.900c.2-.3.5-.3.8-.1 5.500 3.200 11.700 3.300 17 .7.600-.3 1.100.4.5.8-5.300 4.100-13.400 3.700-18.3-.8-.2-.2-.2-.4 0-.6Zm16.200-.4c1.2-.2 3.200-.3 3.6.200.4.600-.2 2.600-1.200 3.600-.3.300-.7.1-.5-.2.4-.9.900-2.300.600-2.700-.3-.400-1.600-.4-2.5-.300-.4 0-.400-.5 0-.6Z"/>',
        'deezer' => '<path d="M1 17h4v2.600H1zm6-3.600h4V16H7zm0 3.6h4v2.600H7zm6-7.200h4v2.600h-4zm0 3.600h4V16h-4zm0 3.600h4v2.600h-4zm6-10.800h4v2.600h-4zm0 3.600h4v2.600h-4zm0 3.600h4V16h-4zm0 3.600h4v2.600h-4z"/>',
        'tidal' => '<path d="m4.4 5.2 3.800 3.800-3.800 3.8L.6 9l3.800-3.8Zm7.6 0L15.800 9 12 12.800 8.200 9 12 5.200Zm7.6 0L23.400 9l-3.800 3.800L15.800 9l3.800-3.8ZM12 12.800l3.800 3.800-3.800 3.8-3.800-3.8 3.800-3.8Z"/>',
        'wave' => '<path d="M2 10h2.4v4H2zm4.400-4h2.4v12H6.400zm4.400-3h2.4v18h-2.4zm4.400 5h2.4v8h-2.4zm4.400 2H22v4h-2.4z"/>',
        'play' => '<path d="M7 4.500v15l12.500-7.500z"/>',
        'pause' => '<path d="M6.500 5h4v14h-4zm7 0h4v14h-4z"/>',
        'close' => '<path d="m6.400 5 5.600 5.600L17.600 5 19 6.400 13.400 12l5.600 5.600-1.400 1.4-5.600-5.600L6.400 19 5 17.600l5.600-5.600L5 6.400z"/>',
    ];
    return '<svg class="rl-ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">' . ($paths[$name] ?? $paths['wave']) . '</svg>';
}

function rl_cover(string $sizes, bool $lazy): string
{
    return '<img class="rl-cover" src="' . rl_e(rl_asset('cover-640.webp')) . '" srcset="' . rl_e(rl_asset('cover-640.webp')) . ' 640w, '
        . rl_e(rl_asset('cover-1200.webp')) . ' 1200w" sizes="' . rl_e($sizes) . '" width="1200" height="1200" alt="' . rl_e(rl_s('cover_alt')) . '"'
        . ($lazy ? ' loading="lazy"' : ' fetchpriority="high"') . ' decoding="async">';
}

/**
 * The release card.
 * $opts: heading (h1|h2|h3), embers (bool, the drifting sparks), lazy (bool, true unless the card opens the page),
 * class ('rl--compact', the in-page size, unless the pop-up asks for its full poster with 'rl--pop').
 */
function rl_card(array $opts = []): string
{
    static $n = 0;
    $release = rl_release();
    if ($release === []) {
        return '';
    }
    $n++;
    $heading = in_array($opts['heading'] ?? 'h2', ['h1', 'h2', 'h3'], true) ? ($opts['heading'] ?? 'h2') : 'h2';
    $id = 'rl-title-' . $n;
    $class = (string) ($opts['class'] ?? 'rl--compact');
    $title = (string) $release['title'];
    $lockup = (string) @file_get_contents(rl_config()['dir'] . '/lockup.svg');

    $stores = '';
    foreach (RL_STORES as $key => [$name, , $icon]) {
        $url = $release['links'][$key] ?? null;
        // Stores without a link yet stay hidden so the live check can switch them on.
        $stores .= '<li data-store="' . $key . '"' . ($url === null ? ' hidden' : '') . '><a'
            . ($url !== null ? ' href="' . rl_e($url) . '"' : '') . ' target="_blank" rel="noopener" aria-label="' . rl_e(sprintf(rl_s('listen_on'), $name)) . '">'
            . rl_icon($icon) . '<span class="rl-store">' . rl_e($name) . '</span></a></li>';
    }

    $status = rl_config()['status'];
    return '<section class="rl ' . rl_e($class) . '" data-rl' . (($opts['embers'] ?? true) ? ' data-rl-embers' : '')
        . ($status !== '' ? ' data-rl-status="' . rl_e($status) . '" data-rl-slug="' . rl_e((string) $release['slug']) . '"' : '') . ' aria-labelledby="' . $id . '">'
        . '<div class="rl-grid"><div class="rl-art"><div class="rl-scene">' . rl_cover($class === 'rl--pop' ? '(min-width: 800px) 560px, 100vw' : '240px', (bool) ($opts['lazy'] ?? true))
        . '<span class="rl-dusk" aria-hidden="true"></span><span class="rl-flare" aria-hidden="true"></span>'
        . '<canvas class="rl-sparks" aria-hidden="true"></canvas></div>'
        . '<button type="button" class="rl-play" data-rl-play data-src="' . rl_e(rl_asset('preview.mp3')) . '"'
        . ' data-play="' . rl_e(rl_s('play_short')) . '" data-pause="' . rl_e(rl_s('pause_short')) . '" data-fail="' . rl_e(rl_s('unavailable')) . '"'
        . ' data-play-label="' . rl_e(rl_s('play')) . '" data-pause-label="' . rl_e(rl_s('pause')) . '" aria-label="' . rl_e(rl_s('play')) . '">'
        . '<span class="rl-play-on">' . rl_icon('play') . '</span><span class="rl-play-off">' . rl_icon('pause') . '</span>'
        . '<span class="rl-play-text">' . rl_e(rl_s('play_short')) . '</span><span class="rl-progress" aria-hidden="true"></span></button>'
        . '</div><div class="rl-body">'
        . '<p class="rl-out">' . rl_e(rl_s('out_now')) . '</p>'
        . '<' . $heading . ' class="rl-title" id="' . $id . '" lang="en"><span class="rl-sr">' . rl_e($title) . '</span>' . $lockup . '</' . $heading . '>'
        . '<p class="rl-by">' . rl_e(rl_s('byline')) . '<span class="rl-date">' . rl_e(rl_s('date')) . '</span></p>'
        . '<ul class="rl-stores" aria-label="' . rl_e(rl_s('stores_label')) . '">' . $stores . '</ul>'
        . '<p class="rl-more">' . rl_e(rl_s('more')) . '</p>'
        . '</div></div></section>';
}

/** Slim one-line banner under the site header; its button opens the pop-up from rl_dialog(). */
function rl_strip(): string
{
    if (!rl_active()) {
        return '';
    }
    $title = (string) rl_release()['title'];
    $text = sprintf(rl_e(rl_s('strip')), '<b lang="en">' . rl_e($title) . '</b>');
    return '<aside class="rl-strip" data-rl-strip data-key="' . rl_e((string) rl_release()['slug']) . '">'
        . '<button type="button" class="rl-strip-open" data-rl-open aria-haspopup="dialog">'
        . '<span class="rl-strip-art"><img src="' . rl_e(rl_asset('cover-160.webp')) . '" width="36" height="36" alt=""></span>'
        . '<span class="rl-strip-text"><span class="rl-strip-long">' . $text . '</span>'
        . '<b class="rl-strip-short" lang="en">' . rl_e($title) . '</b></span>'
        . '<span class="rl-strip-go">' . rl_icon('play') . rl_e(rl_s('listen')) . '</span></button>'
        . '<button type="button" class="rl-strip-x" data-rl-hide aria-label="' . rl_e(rl_s('hide')) . '">' . rl_icon('close') . '</button></aside>';
}

/** The pop-up. With $auto it also opens by itself, at most once a day per browser. */
function rl_dialog(bool $auto = false): string
{
    if (!rl_active()) {
        return '';
    }
    return '<dialog class="rl-dialog" data-rl-dialog data-key="' . rl_e((string) rl_release()['slug']) . '"' . ($auto ? ' data-rl-auto' : '') . ' tabindex="-1" autofocus'
        . ' aria-label="' . rl_e((string) rl_release()['title']) . '">'
        . '<button type="button" class="rl-close" data-rl-close aria-label="' . rl_e(rl_s('close')) . '">' . rl_icon('close') . '</button>'
        . rl_card(['heading' => 'h2', 'embers' => false, 'class' => 'rl--pop'])
        . '</dialog>';
}

/** Body of the live-links endpoint. */
function rl_status_response(): void
{
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: public, max-age=300');
    header('X-Content-Type-Options: nosniff');
    header('X-Robots-Tag: noindex');
    $release = rl_release();
    // The slug lets a cached card refuse links that belong to another release.
    echo json_encode($release === [] ? new stdClass() : ['slug' => $release['slug'], 'stores' => (object) $release['links']], JSON_UNESCAPED_SLASHES);
}
