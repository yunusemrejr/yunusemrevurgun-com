<?php
// Socials model backs the site footer's social list (and /contact, /more,
// home JSON-LD). Loaded once; the class definition itself is inert until used.
require_once dirname(__DIR__) . '/../models/Socials.php';
require_once __DIR__ . '/ebook.php';
require_once __DIR__ . '/icons.php';
require_once __DIR__ . '/figure.php';
require_once __DIR__ . '/seo.php';
require_once __DIR__ . '/scene.php';
require_once __DIR__ . '/release_spot.php';

rl_config([
    'data' => dirname(__DIR__, 2) . '/content/release-spotlight.json',
    'dir' => dirname(__DIR__, 2) . '/assets/release',
    'url' => '/assets/release',
    'status' => '/api/release-status.php',
]);

if (!function_exists('ui_release_promos')) {
    function ui_release_promos(string $path): bool
    {
        return http_response_code() < 400
            && !preg_match('~^admin(?:/|$)~i', $path)
            && !in_array(strtolower($path), ['yunobot', 'gemmaclaim', 'yaver', 'chessko', 'jelloshop'], true)
            && rl_active();
    }
}

if (!function_exists('ui_render_head')) {
    function ui_render_head(string $title, string $description, array $extraMeta = []): void
    {
        // A single metadata owner avoids conflicting crawler and sharing hints.
        $ogType = $extraMeta['og_type'] ?? 'website';
        foreach ($extraMeta as $value) {
            if (is_string($value) && preg_match('/<meta property="og:type" content="([^"]+)"/', $value, $match)) {
                $ogType = $match[1];
            }
        }
        if (http_response_code() >= 400) $extraMeta['robots'] = 'noindex,follow';

        // Critical path. The two faces below paint the navbar and the first heading
        // on every page, yet the browser only learns of them after variables.css
        // has downloaded and parsed, so they are preloaded in parallel. The same
        // resources go out as Link headers (this must run before any output):
        // Cloudflare caches those and replays them as 103 Early Hints, so the
        // browser can fetch CSS and fonts during the origin round trip instead of
        // after it. Attributes match the <link> tags below exactly, so each file
        // is requested once.
        $cssHref = static fn(string $file): string => FULL_BASE_PATH . 'assets/css/' . $file . '?v=' . filemtime(__DIR__ . '/../../assets/css/' . $file);
        $fontHref = static fn(string $file): string => FULL_BASE_PATH . 'assets/fonts/' . $file;
        $coreCss = is_file(__DIR__ . '/../../assets/css/core.bundle.min.css')
            ? [$cssHref('core.bundle.min.css')]
            : array_map($cssHref, ['variables.css', 'ui-rebuild.css', 'ebook.css', 'field.css', 'blueprint.css', 'detail.css', 'scenery.css', 'atlas.css', 'monograph.css', 'sketch-doodles.css', 'sketch.css']);
        $fontFiles = ['shantell-latin.woff2', 'atkinson-next-latin.woff2'];
        $coreFonts = array_map($fontHref, $fontFiles);
        $lcpImage = is_array($extraMeta['lcp_image'] ?? null) ? $extraMeta['lcp_image'] : null;
        // The first path segment names the "sheet" (about, portfolio, yunobot ...). It rides on <html>
        // so the drafting layer can key a rule to one page without every view adding a body class.
        $sheetPath = trim((string)parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH), '/');
        $sheetKey = $sheetPath === '' ? 'home' : strtolower((string)preg_replace('/[^a-z0-9-]/i', '', strtok($sheetPath, '/')));
        if (http_response_code() >= 400) $sheetKey = 'error';
        // A section index with a painted scene band (views/includes/scene.php): its poster is the LCP.
        if (!$lcpImage && $sheetKey !== 'home' && substr_count($sheetPath, '/') === 0 && ($sceneFamily = ui_scene_for_page($sheetKey))) {
            $scenePoster = ui_scene_poster($sceneFamily, ui_scene_daypart(), 'wide');
            if ($scenePoster) $lcpImage = ['src' => $scenePoster];
        }
        if (!headers_sent()) {
            // Time the application spent before the first byte of HTML (queries are done
            // by the time a view renders its head); visible in DevTools and Lighthouse.
            header('Server-Timing: app;dur=' . number_format((microtime(true) - (float)($_SERVER['REQUEST_TIME_FLOAT'] ?? microtime(true))) * 1000, 1, '.', ''));
            foreach ($coreCss as $href) header('Link: <' . $href . '>; rel=preload; as=style', false);
            foreach ($coreFonts as $href) header('Link: <' . $href . '>; rel=preload; as=font; type="font/woff2"; crossorigin', false);
            // One concrete file, never a srcset: Cloudflare re-serialises Link headers into
            // 103 Early Hints without their quotes, and a srcset's commas then split the
            // header into invalid pieces that browsers ignore (measured on production).
            if ($lcpImage) header('Link: <' . $lcpImage['src'] . '>; rel=preload; as=image; fetchpriority=high', false);
        }
        ?>
<!DOCTYPE html>
<html lang="en" data-sheet="<?= htmlspecialchars($sheetKey) ?>" data-light="<?= ui_scene_daypart() ?>">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="theme-color" content="<?= ui_scene_daypart() === 'night' ? '#0c1122' : '#1c2b20' ?>">
    <?php
    // Pages may override the index directive via extraMeta['robots'] (e.g. the
    // search results page, which is thin and has an unbounded ?q= URL space).
    // Overridden here rather than emitted as a second tag: two robots metas
    // make crawlers guess.
    $robots = is_string($extraMeta['robots'] ?? null) && $extraMeta['robots'] !== ''
        ? $extraMeta['robots']
        : 'index,follow,max-snippet:-1,max-image-preview:large,max-video-preview:-1';

    // Faceted variants (view toggle, page size, topic filter, in-page search)
    // re-list content that already has a home URL, and their parameter space is
    // unbounded. Keep them followable but out of the index, and give them a
    // self-referencing canonical below so no signal contradicts the noindex.
    // A page that sets its own robots directive (search, 4xx) keeps it. Tracking
    // parameters are deliberately NOT facets: those URLs keep canonicalising to
    // the clean page, which is the right consolidation for them.
    $activeFacets = [];
    foreach (['per', 'view', 'topic', 'q', 'type', 'sort', 'filter', 'category', 'tag', 'album', 'year'] as $facetKey) {
        if (isset($_GET[$facetKey]) && is_string($_GET[$facetKey])) {
            $activeFacets[$facetKey] = mb_substr($_GET[$facetKey], 0, 80);
        }
    }
    $isFacetRequest = $activeFacets !== [] && !(is_string($extraMeta['robots'] ?? null) && $extraMeta['robots'] !== '');
    if ($isFacetRequest) $robots = 'noindex,follow';
    ?>
    <meta name="robots" content="<?= htmlspecialchars($robots) ?>">
    <title><?= htmlspecialchars($title) ?></title>
    <meta name="description" content="<?= htmlspecialchars($description) ?>">
    <?php
    $requestPath = (string)parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
    $basePath = rtrim((string)parse_url(FULL_BASE_PATH, PHP_URL_PATH), '/');
    if ($basePath !== '' && str_starts_with($requestPath, $basePath . '/')) {
        $requestPath = substr($requestPath, strlen($basePath));
    }
    $normalizedPath = '/' . trim($requestPath, '/');
    if (in_array($normalizedPath, ['/home', '/index', '/index.php'], true)) $normalizedPath = '/';
    $canonical = $extraMeta['canonical'] ?? (rtrim(FULL_BASE_PATH, '/') . $normalizedPath);
    if ($isFacetRequest) {
        ksort($activeFacets);
        if (isset($_GET['page']) && is_string($_GET['page']) && ctype_digit($_GET['page']) && (int)$_GET['page'] > 1) {
            $activeFacets['page'] = (string)(int)$_GET['page'];
        }
        $canonical = rtrim(FULL_BASE_PATH, '/') . $normalizedPath . '?' . http_build_query($activeFacets);
    }
    ?>
    <?php if (http_response_code() < 400): ?>
    <link rel="canonical" href="<?= htmlspecialchars($canonical) ?>">
    <?php endif; ?>
    <?php
    // Default Open Graph / social-share image: the landing photograph composed
    // into a 1200x630 card. Regenerate with dev/scripts/build-og-image.sh after
    // the photograph or the palette tokens change. Versioned with filemtime so
    // platforms and intermediary caches pick up a regenerated card.
    // Pages may override the social-share image via extraMeta['og_image']
    // (emitted BEFORE any page-specific og:image tag so it wins for crawlers
    // that use the first tag).
    $ogImageFile = __DIR__ . '/../../assets/images/og-image.png';
    $defaultOgImage = (is_string($extraMeta['og_image'] ?? null) && $extraMeta['og_image'] !== '')
        ? $extraMeta['og_image']
        : FULL_BASE_PATH . 'assets/images/og-image.png?v=' . (@filemtime($ogImageFile) ?: '1');
    $defaultOgTitle = htmlspecialchars($title, ENT_QUOTES);
    $ogImageAlt = htmlspecialchars(is_string($extraMeta['og_image_alt'] ?? null) && $extraMeta['og_image_alt'] !== '' ? $extraMeta['og_image_alt'] : $title, ENT_QUOTES);
    $defaultOgDesc = htmlspecialchars($description, ENT_QUOTES);
    // Declaring the raster's real size lets platforms reserve preview space in one
    // pass. Measured, not assumed: omitted when the file is remote or unreadable.
    $ogImageSize = '';
    $ogImagePath = __DIR__ . '/../../' . ltrim((string)parse_url($defaultOgImage, PHP_URL_PATH), '/');
    if (is_file($ogImagePath)) {
        $ogImageDims = @getimagesize($ogImagePath);
        if (is_array($ogImageDims)) {
            $ogImageSize = sprintf(
                '<meta property="og:image:width" content="%d">' . "\n    "
                . '<meta property="og:image:height" content="%d">' . "\n    "
                . '<meta property="og:image:type" content="%s">',
                $ogImageDims[0],
                $ogImageDims[1],
                $ogImageDims['mime']
            );
        }
    }
    ?>
    <meta property="og:type" content="<?= htmlspecialchars($ogType, ENT_QUOTES) ?>">
    <meta property="og:locale" content="en_US">
    <meta property="og:url" content="<?= htmlspecialchars($canonical) ?>">
    <meta property="og:title" content="<?= $defaultOgTitle ?>">
    <meta property="og:description" content="<?= $defaultOgDesc ?>">
    <meta property="og:image" content="<?= htmlspecialchars($defaultOgImage) ?>">
    <?= $ogImageSize . "\n" ?>
    <meta property="og:image:alt" content="<?= $ogImageAlt ?>">
    <meta property="og:site_name" content="Yunus Emre Vurgun">
    <meta name="author" content="Yunus Emre Vurgun">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:url" content="<?= htmlspecialchars($canonical) ?>">
    <meta name="twitter:title" content="<?= $defaultOgTitle ?>">
    <meta name="twitter:description" content="<?= $defaultOgDesc ?>">
    <meta name="twitter:image" content="<?= htmlspecialchars($defaultOgImage) ?>">
    <meta name="twitter:image:alt" content="<?= $ogImageAlt ?>">
    <?php
    // Identity corroboration, derived from the same socials table the footer
    // renders: rel="me" lets Mastodon/Fediverse verify this domain belongs to
    // those profiles (and vice versa), fediverse:creator credits the author
    // when a page is shared there, and twitter:creator/site do the same on X.
    // All invisible; emitted only for profiles that actually exist.
    try {
        foreach ((new Socials())->getActiveLinks() as $soc) {
            $socUrl = trim((string)($soc['url'] ?? ''));
            if ($socUrl === '' || !preg_match('#^https://#i', $socUrl)) continue;
            echo '    <link rel="me" href="' . htmlspecialchars($socUrl, ENT_QUOTES) . '">' . "\n";
            if (preg_match('~^https://([^/]+)/@([A-Za-z0-9_]+)~', $socUrl, $m) && !str_contains($m[1], 'threads') && !str_contains($m[1], 'instagram')) {
                echo '    <meta name="fediverse:creator" content="@' . htmlspecialchars($m[2] . '@' . $m[1], ENT_QUOTES) . '">' . "\n";
            }
            if (preg_match('~^https://(?:www\.)?(?:twitter\.com|x\.com)/([A-Za-z0-9_]{1,15})(?:[/?#]|$)~i', $socUrl, $m)) {
                echo '    <meta name="twitter:creator" content="@' . htmlspecialchars($m[1], ENT_QUOTES) . '">' . "\n";
                echo '    <meta name="twitter:site" content="@' . htmlspecialchars($m[1], ENT_QUOTES) . '">' . "\n";
            }
        }
    } catch (Throwable $e) { /* socials are decorative here; never break a page for them */ }
    // Pages that know their true content-change time pass extraMeta['date_modified']
    // (ISO 8601). It surfaces as og:updated_time and in the WebPage node below —
    // a freshness signal that is only ever as new as the content really is.
    $dateModified = null;
    if (is_string($extraMeta['date_modified'] ?? null)) {
        $stamp = strtotime($extraMeta['date_modified']);
        if ($stamp !== false && $stamp > 0 && $stamp <= time()) $dateModified = date('c', $stamp);
    }
    if ($dateModified !== null && http_response_code() < 400) {
        echo '    <meta property="og:updated_time" content="' . $dateModified . '">' . "\n";
    }
    ?>
    <link rel="sitemap" type="application/xml" title="Sitemap" href="<?= FULL_BASE_PATH ?>sitemap.xml">
    <link rel="alternate" type="text/plain" title="LLMs" href="<?= FULL_BASE_PATH ?>llms.txt">
    <link rel="alternate" type="application/rss+xml" title="Journal (RSS)" href="<?= FULL_BASE_PATH ?>blog.xml">
    <link rel="alternate" type="application/rss+xml" title="Updates (RSS)" href="<?= FULL_BASE_PATH ?>updates.xml">
    <link rel="alternate" type="application/rss+xml" title="Random Memories (RSS)" href="<?= FULL_BASE_PATH ?>rmrp.xml">
    <link rel="alternate" type="application/atom+xml" title="All content (Atom)" href="<?= FULL_BASE_PATH ?>atom.xml">
    <link rel="alternate" type="application/feed+json" title="All content (JSON Feed)" href="<?= FULL_BASE_PATH ?>feed.json">
    <link rel="search" type="application/opensearchdescription+xml" title="Yemre" href="<?= FULL_BASE_PATH ?>opensearch.xml">
    <link rel="manifest" href="<?= FULL_BASE_PATH ?>manifest.json?v=<?= filemtime(__DIR__ . '/../../manifest.json') ?>">
    <?php
    // Brand icons: the forked-Y mark, built by dev/scripts/build-brand-assets.py.
    $iconV = static fn(string $f): string => FULL_BASE_PATH . 'assets/images/' . $f . '?v=' . (@filemtime(__DIR__ . '/../../assets/images/' . $f) ?: '1');
    ?>
    <link rel="icon" type="image/svg+xml" href="<?= $iconV('favicon.svg') ?>">
    <link rel="icon" type="image/png" sizes="32x32" href="<?= $iconV('favicon-32.png') ?>">
    <link rel="shortcut icon" href="<?= $iconV('favicon.ico') ?>">
    <link rel="apple-touch-icon" sizes="180x180" href="<?= $iconV('apple-touch-icon.png') ?>">
    <meta name="msapplication-TileImage" content="<?= $iconV('pwa-icon-192.png') ?>">
    <meta name="msapplication-TileColor" content="#1c2b20">
    <?php $collectionPage = in_array(trim($requestPath, '/'), ['post-code','science-corner','comedy','music','videos','downloads','slop','papers','more','rmrp'], true); ?>
    <?php foreach ($coreFonts as $href): ?>
    <link rel="preload" href="<?= $href ?>" as="font" type="font/woff2" crossorigin>
    <?php endforeach; ?>
    <?php if ($lcpImage): ?>
    <link rel="preload" as="image" href="<?= htmlspecialchars($lcpImage['src']) ?>" fetchpriority="high">
    <?php endif; ?>
    <?php if ($collectionPage): ?>
    <link rel="stylesheet" href="<?= FULL_BASE_PATH ?>assets/css/collections.css?v=<?= filemtime(__DIR__ . '/../../assets/css/collections.css') ?>">
    <script data-cfasync="false" src="<?= FULL_BASE_PATH ?>assets/js/collections.js?v=<?= filemtime(__DIR__ . '/../../assets/js/collections.js') ?>" defer></script>
    <?php endif; ?>
    <?php foreach ($coreCss as $href): ?>
    <link rel="stylesheet" href="<?= $href ?>">
    <?php endforeach; ?>
    <?= ui_release_promos($sheetPath) || $sheetKey === 'music' ? rl_head() : '' ?>
    <?php if (isset($extraMeta['yunobot']) && $extraMeta['yunobot']): ?>
    <link rel="stylesheet" href="<?= FULL_BASE_PATH ?>assets/css/yunobot.css?v=<?= filemtime(__DIR__ . '/../../assets/css/yunobot.css') ?>">
    <?php endif; ?>
    <?php if (isset($extraMeta['gemmaclaim']) && $extraMeta['gemmaclaim']): ?>
    <link rel="stylesheet" href="<?= FULL_BASE_PATH ?>assets/css/gemmaclaim.css?v=<?= filemtime(__DIR__ . '/../../assets/css/gemmaclaim.css') ?>">
    <?php endif; ?>
    <?php if (isset($extraMeta['yaver']) && $extraMeta['yaver']): ?>
    <link rel="stylesheet" href="<?= FULL_BASE_PATH ?>assets/css/yaver.css?v=<?= filemtime(__DIR__ . '/../../assets/css/yaver.css') ?>">
    <?php endif; ?>
    <?php if (isset($extraMeta['chessko']) && $extraMeta['chessko']): ?>
    <link rel="stylesheet" href="<?= FULL_BASE_PATH ?>assets/css/chessko-site.css?v=<?= filemtime(__DIR__ . '/../../assets/css/chessko-site.css') ?>">
    <?php endif; ?>
    <?php if (isset($extraMeta['chessko']) && $extraMeta['chessko'] === 'game'): ?>
    <link rel="stylesheet" href="<?= FULL_BASE_PATH ?>assets/chessko/css/chessko.css?v=<?= filemtime(__DIR__ . '/../../assets/chessko/css/chessko.css') ?>">
    <?php endif; ?>
    <?php if (isset($extraMeta['jelloshop']) && $extraMeta['jelloshop']): ?>
    <link rel="stylesheet" href="<?= FULL_BASE_PATH ?>assets/css/jelloshop.css?v=<?= filemtime(__DIR__ . '/../../assets/css/jelloshop.css') ?>">
    <?php endif; ?>
    <?php if (isset($extraMeta['music']) && $extraMeta['music']): ?>
    <link rel="stylesheet" href="<?= FULL_BASE_PATH ?>assets/css/music.css?v=<?= filemtime(__DIR__ . '/../../assets/css/music.css') ?>">
    <?php endif; ?>
    <?php if (isset($extraMeta['downloads']) && $extraMeta['downloads']): ?>
    <link rel="stylesheet" href="<?= FULL_BASE_PATH ?>assets/css/downloads.css?v=<?= filemtime(__DIR__ . '/../../assets/css/downloads.css') ?>">
    <?php endif; ?>
    <?php if (isset($extraMeta['docs']) && $extraMeta['docs']): ?>
    <link rel="stylesheet" href="<?= FULL_BASE_PATH ?>assets/css/docs.css?v=<?= filemtime(__DIR__ . '/../../assets/css/docs.css') ?>">
    <?php endif; ?>
    <?php if (isset($extraMeta['hero']) && $extraMeta['hero']): ?>
    <link rel="stylesheet" href="<?= FULL_BASE_PATH ?>assets/css/hero.css?v=<?= filemtime(__DIR__ . '/../../assets/css/hero.css') ?>">
    <?php /* Low-end and data-saver devices get the finished hero with no intro and no looping motion; the choice
       must be made before first paint, so it is a tiny inline script. */ ?>
    <script data-cfasync="false">(function(){var n=navigator,c=n.connection||{};if(c.saveData||(n.deviceMemory&&n.deviceMemory<=2)||(n.hardwareConcurrency&&n.hardwareConcurrency<=2))document.documentElement.setAttribute('data-motion','lite')})()</script>
    <?php endif; ?>
    <?php foreach ($extraMeta as $key => $value):
        if (!is_int($key) && !is_string($key)) continue;
        if (is_string($key) && in_array($key, ['yunobot', 'gemmaclaim', 'yaver', 'chessko', 'jelloshop', 'music', 'downloads', 'docs', 'hero', 'og_image', 'og_image_alt', 'og_type', 'robots', 'canonical', 'lcp_image', 'date_modified'], true)) continue;
        if (!empty($value) && is_string($value)) {
            // Defaults above already own these tags; page-specific article data remains.
            if (preg_match('/<meta (?:name|property)="(?:author|description|keywords|og:(?:type|url|title|description|image)|twitter:(?:card|url|title|description|image))"/', $value)) continue;
            echo $value . "\n";
        }
    endforeach;
    // Inner pages that did not build their own BreadcrumbList get one from their path.
    $ownCrumbs = false;
    foreach ($extraMeta as $value) {
        if (is_string($value) && str_contains($value, 'BreadcrumbList')) { $ownCrumbs = true; break; }
    }
    $autoCrumbs = null;
    if (!$ownCrumbs && !preg_match('/\bnoindex\b/i', $robots) && !$isFacetRequest && http_response_code() < 400 && $normalizedPath !== '/') {
        $autoCrumbs = seo_auto_breadcrumbs($normalizedPath, $title);
        if ($autoCrumbs) $autoCrumbs['@id'] = $canonical . '#breadcrumb';
    }
    // One WebPage node per page ties the entity graph together: this page is
    // part of the one WebSite, about/by the one Person, with its share image
    // as primary image and (when known) its true modification date. Pages
    // that already declare a page-level node (CollectionPage, ProfilePage,
    // FAQPage...) keep theirs as the single page entity — never two.
    $ownPageNode = false;
    foreach ($extraMeta as $value) {
        if (is_string($value) && preg_match('/"@type"\s*:\s*"(?:WebPage|CollectionPage|ProfilePage|FAQPage|AboutPage|ContactPage|SearchResultsPage|ItemPage|BlogPosting)"/', $value)) { $ownPageNode = true; break; }
    }
    $graphNodes = [];
    if ($autoCrumbs) $graphNodes[] = $autoCrumbs;
    if (!$ownPageNode && !$isFacetRequest && http_response_code() < 400 && !str_starts_with($normalizedPath, '/search')) {
        $origin = rtrim(FULL_BASE_PATH, '/');
        $webPage = [
            '@type' => 'WebPage',
            '@id' => $canonical . '#webpage',
            'url' => $canonical,
            'name' => $title,
            'description' => $description,
            'inLanguage' => 'en-US',
            'isPartOf' => ['@id' => $origin . '/#website'],
            'about' => ['@id' => $origin . '/#person'],
            'author' => ['@id' => $origin . '/#person'],
        ];
        $primaryImage = ['@type' => 'ImageObject', 'url' => $defaultOgImage];
        if (isset($ogImageDims) && is_array($ogImageDims)) {
            $primaryImage['width'] = (int)$ogImageDims[0];
            $primaryImage['height'] = (int)$ogImageDims[1];
        }
        $webPage['primaryImageOfPage'] = $primaryImage;
        if ($autoCrumbs) $webPage['breadcrumb'] = ['@id' => $canonical . '#breadcrumb'];
        if ($dateModified !== null) $webPage['dateModified'] = $dateModified;
        $graphNodes[] = $webPage;
    }
    if ($graphNodes !== []) echo seo_script($graphNodes) . "\n";
    ?>
</head>
<?php
    }
}

if (!function_exists('ui_render_breadcrumbs')) {
    function ui_render_breadcrumbs(array $items): void
    {
        if ($items === []) return;
        echo '<nav class="ui-breadcrumbs" aria-label="Breadcrumb"><ol class="ui-breadcrumbs-list">';
        $last = count($items) - 1;
        foreach (array_values($items) as $i => $item) {
            $label = htmlspecialchars((string)($item['label'] ?? ''), ENT_QUOTES, 'UTF-8');
            $url = $item['url'] ?? null;
            echo '<li>';
            if ($i === $last) echo '<span aria-current="page">' . $label . '</span>';
            elseif (is_string($url) && $url !== '') echo '<a href="' . htmlspecialchars($url, ENT_QUOTES, 'UTF-8') . '">' . $label . '</a>';
            else echo '<span>' . $label . '</span>';
            echo '</li>';
        }
        echo '</ol></nav>';
    }
}

if (!function_exists('ui_nav_items')) {
    function ui_nav_items(): array
    {
        return [
            ['label' => 'Home', 'href' => FULL_BASE_PATH],
            ['label' => 'About', 'href' => FULL_BASE_PATH . 'about'],
            ['label' => 'Portfolio', 'href' => FULL_BASE_PATH . 'portfolio'],
            ['label' => 'Gallery', 'href' => FULL_BASE_PATH . 'gallery'],
            ['label' => 'Blog', 'href' => FULL_BASE_PATH . 'blog'],
            ['label' => 'Travel', 'href' => FULL_BASE_PATH . 'travel'],
            ['label' => 'Updates', 'href' => FULL_BASE_PATH . 'updates'],
            ['label' => 'Contact', 'href' => FULL_BASE_PATH . 'contact'],
        ];
    }
}

if (!function_exists('ui_render_light_switch')) {
    /**
     * The light switch: follow Istanbul's hour, or hold dawn, day or night. Buttons only do something with
     * JavaScript (assets/js/ui-interactions.js stores the choice in the yev_light cookie and reloads), so the
     * group stays hidden until the script reveals it.
     */
    function ui_render_light_switch(): void
    {
        $choice = ui_light_choice();
        $lights = [
            'auto' => ['Follow Istanbul\'s hour', '<circle cx="12" cy="12" r="8.2"/><path d="M12 7.4V12l3.1 1.9"/>'],
            'day' => ['White pages', '<circle cx="12" cy="12" r="3.9"/><path d="M12 3.4v2.3M12 18.3v2.3M3.4 12h2.3M18.3 12h2.3M5.9 5.9l1.6 1.6M16.5 16.5l1.6 1.6M18.1 5.9l-1.6 1.6M7.5 16.5l-1.6 1.6"/>'],
            'night' => ['Black pages', '<path d="M19.6 14.4A8 8 0 1 1 9.6 4.4a6.4 6.4 0 0 0 10 10Z"/>'],
        ];
        ?>
<div class="ui-light" role="group" aria-label="Light" data-light-switch hidden>
    <?php foreach ($lights as $key => [$label, $paths]):
        $on = $key === 'auto' ? $choice === null : ($choice === 'dawn' ? 'day' : $choice) === $key; ?>
    <button class="ui-light-lamp" type="button" data-light-set="<?= $key ?>" aria-pressed="<?= $on ? 'true' : 'false' ?>" title="<?= htmlspecialchars($label) ?>">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><?= $paths ?></svg>
        <span class="ui-sr-only"><?= htmlspecialchars($label) ?></span>
    </button>
    <?php endforeach; ?>
</div>
<?php
    }
}

if (!function_exists('ui_render_navbar')) {
    function ui_render_navbar(string $active = '', bool $isHome = false): void
    {
        // Active state is path-driven: the request path decides, so two items
        // can never light at once. The legacy $active label is only a
        // fallback when the path matches no top-level section. Pages grouped
        // under /more light the More entry instead of nothing.
        $normalizedActive = strtolower(trim($active));
        $requestPath = trim(parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH) ?? '', '/');
        $requestPath = strtolower($requestPath);
        if ($requestPath === '') {
            $requestPath = 'home';
        }
        $morePaths = ['yunobot', 'gemmaclaim', 'yaver', 'chessko', 'jelloshop', 'post-code', 'science-corner', 'music', 'comedy', 'videos', 'downloads', 'rmrp', 'papers'];
        $firstSegment = strtok($requestPath, '/');
        $moreActive = $requestPath === 'more' || in_array($firstSegment, $morePaths, true);
        $pathHitsSection = false;
        foreach (ui_nav_items() as $probe) {
            $probePath = strtolower(trim(parse_url($probe['href'], PHP_URL_PATH) ?? '', '/'));
            if ($probePath === '') {
                if ($requestPath === 'home') { $pathHitsSection = true; break; }
            } elseif ($requestPath === $probePath || str_starts_with($requestPath, $probePath . '/')) {
                $pathHitsSection = true;
                break;
            }
        }
        ?>
<?php include __DIR__ . '/sketch-defs.svg.php'; ?>
<a class="ui-skip-link" href="#main-content">Skip to content</a>
<header class="ui-navbar-wrap">
    <?php $releasePromos = ui_release_promos($requestPath); ?>
    <?php if (!$releasePromos): ?>
        <?php ui_render_ebook_notice(); ?>
    <?php elseif (!in_array($requestPath, ['home', 'music'], true)): ?>
        <?= rl_strip() ?>
    <?php endif; ?>
    <nav class="ui-navbar" aria-label="Main">
        <div class="ui-nav-left">
            <a class="ui-wordmark" href="<?= FULL_BASE_PATH ?>" aria-label="Yemre — home">
                <img class="ui-wordmark-mark" src="<?= FULL_BASE_PATH ?>assets/images/brand/logo-mark.svg?v=<?= @filemtime(__DIR__ . '/../../assets/images/brand/logo-mark.svg') ?: 1 ?>" width="36" height="36" alt="" decoding="async">
                <span>Yemre</span>
            </a>
            <ul class="ui-nav-links" role="list">
                <?php foreach (ui_nav_items() as $item):
                    $itemLabel = strtolower($item['label']);
                    $itemPath = trim(parse_url($item['href'], PHP_URL_PATH) ?? '', '/');
                    $itemPath = strtolower($itemPath);
                    if ($itemPath === '') {
                        $isActive = ($requestPath === 'home');
                    } elseif ($requestPath === $itemPath || str_starts_with($requestPath, $itemPath . '/')) {
                        $isActive = true;
                    } else {
                        $isActive = !$pathHitsSection && $normalizedActive !== '' && $normalizedActive === $itemLabel;
                    }
                    ?>
                <li>
                    <a class="ui-nav-link<?= $isActive ? ' is-active' : '' ?>" href="<?= htmlspecialchars($item['href']) ?>"<?= $isActive ? ' aria-current="page"' : '' ?>>
                        <span><?= htmlspecialchars($item['label']) ?></span>
                    </a>
                </li>
                <?php endforeach; ?>
                <li>
                    <a class="ui-nav-link ui-nav-link-more<?= $moreActive ? ' is-active' : '' ?>" href="<?= FULL_BASE_PATH ?>more"<?= $moreActive ? ' aria-current="page"' : '' ?>>More<span class="ui-sr-only"> projects and pages</span></a>
                </li>
            </ul>
            <?php ui_render_light_switch(); ?>
            <button class="ui-mobile-toggle" type="button" aria-label="Open menu" data-mobile-menu-open aria-expanded="false" aria-controls="uiMobileMenu"><span></span><span></span><span></span></button>
        </div>
    </nav>
</header>
<div class="ui-mobile-menu" id="uiMobileMenu" aria-hidden="true">
    <div class="ui-mobile-backdrop" data-mobile-menu-close></div>
    <div class="ui-mobile-panel" role="dialog" aria-modal="true" aria-label="Site navigation">
        <button class="ui-mobile-close" type="button" aria-label="Close menu" data-mobile-menu-close>×</button>
        <ul class="ui-mobile-links" role="list">
            <?php foreach (ui_nav_items() as $item): ?>
                <li><a href="<?= htmlspecialchars($item['href']) ?>" data-mobile-menu-close><?= htmlspecialchars($item['label']) ?></a></li>
            <?php endforeach; ?>
            <li><a href="<?= FULL_BASE_PATH ?>more" data-mobile-menu-close>More<span class="ui-sr-only"> projects and pages</span></a></li>
            <li><a href="<?= EBOOK_URL ?>" target="_blank" rel="noopener noreferrer">Book ↗</a></li>
        </ul>
        <?php ui_render_light_switch(); ?>
    </div>
</div>
<?= $releasePromos ? rl_dialog(true) : '' ?>
<?php
    }
}



if (!function_exists('ui_hampton_asset')) {
    // Versioned URL for a decorative cameo asset, or null when it is absent
    // (a missing cameo must never break a page). Regeneration notes:
    // dev/scripts/build-hampton-cameo.sh.
    function ui_hampton_asset(string $file): ?string
    {
        $path = __DIR__ . '/../../assets/images/' . $file;
        return is_file($path)
            ? FULL_BASE_PATH . 'assets/images/' . $file . '?v=' . filemtime($path)
            : null;
    }
}

if (!function_exists('ui_portrait_url')) {
    // Versioned URL for the masthead portrait and the Person schema image.
    // The pencil sketch replaced the photograph at the same filename, so the
    // URL has to change with the file or browsers and the CDN edge keep the
    // cached old bytes for up to the image max-age.
    function ui_portrait_url(): string
    {
        $path = __DIR__ . '/../../assets/images/yunus-emre-vurgun-portrait.jpg';
        $version = @filemtime($path);
        return FULL_BASE_PATH . 'assets/images/yunus-emre-vurgun-portrait.jpg'
            . ($version ? '?v=' . $version : '');
    }
}

if (!function_exists('ui_image_size_attrs')) {
    /**
     * width/height attributes for an image stored under the site root (for example
     * 'uploads/gallery/x.jpg'), read from the file itself. With both attributes the
     * browser reserves the box before the file arrives, so nothing shifts. Returns
     * an empty string for remote, missing or unreadable files rather than guessing.
     */
    function ui_image_size_attrs(?string $relativePath): string
    {
        $relativePath = ltrim((string)$relativePath, '/');
        if ($relativePath === '' || str_contains($relativePath, '..') || preg_match('#^[a-z][a-z0-9+.-]*:#i', $relativePath)) return '';
        $file = dirname(__DIR__, 2) . '/' . $relativePath;
        $size = is_file($file) ? @getimagesize($file) : false;
        return is_array($size) && $size[0] > 0 && $size[1] > 0 ? ' width="' . (int)$size[0] . '" height="' . (int)$size[1] . '"' : '';
    }
}

if (!function_exists('ui_render_hampton')) {
    /**
     * Decorative Hampton the Hampster cameo: the 2001 hamsterdance.com dance
     * loop with its white background removed and halved to 58x69.
     *
     * Ornament only — hidden from assistive tech, not focusable, pointer events
     * off, and parked in a margin the page already owns so it never covers a
     * control. The still frame covers visitors who prefer reduced motion.
     */
    function ui_render_hampton(string $variant): void
    {
        $gif = ui_hampton_asset('hampton.gif');
        if ($gif === null) return;
        $still = ui_hampton_asset('hampton-still.png');
        $variant = preg_replace('/[^a-z0-9-]/', '', strtolower($variant));
        if ($variant === '') $variant = 'footer-right';
        ?>
<span class="ui-hampton ui-hampton--<?= htmlspecialchars($variant) ?>" aria-hidden="true">
    <picture>
        <?php if ($still !== null): ?><source srcset="<?= htmlspecialchars($still) ?>" media="(prefers-reduced-motion: reduce)"><?php endif; ?>
        <img class="ui-hampton-img" src="<?= htmlspecialchars($gif) ?>" width="58" height="69" alt="" loading="lazy" decoding="async">
    </picture>
</span>
<?php
    }
}

if (!function_exists('ui_render_footer')) {
    /**
     * @param string|null $hampton Optional decorative cameo variant to park in
     *        the footer corner (see ui_render_hampton). Null renders nothing.
     */
    function ui_render_footer(?string $hampton = null): void
    {
        $socialsModel = new Socials();
        $footerSocials = $socialsModel->getActiveByLocation('footer');
        $hasPopup = false;
        foreach ($footerSocials as $s) {
            if ($s['kind'] === Socials::KIND_POPUP) { $hasPopup = true; break; }
        }
        ?>
<footer class="ui-footer">
    <div class="ui-footer-inner">
        <div>
            <p class="ui-footer-name">Yunus Emre Vurgun</p>
            <p class="ui-footer-tag">Software developer &amp; IT specialist in Istanbul — AI/ML systems and operational technology.</p>
            <p class="ui-footer-heading ui-footer-hour">Istanbul <time data-istanbul-clock><?= (new DateTimeImmutable('now', new DateTimeZone('Europe/Istanbul')))->format('H:i') ?></time> · <?= ui_scene_daypart() ?> light · 41.0082° N · 28.9784° E <button type="button" class="ui-atelier-shuffle" data-atelier-shuffle aria-label="Redraw the margin sketches" title="Redraw the margin sketches"><span class="ui-atelier-plate" data-atelier-plate>Redraw</span></button></p>
            <p class="ui-footer-copy">© <?= date('Y') ?> Yunus Emre Vurgun. All rights reserved.</p>
        </div>
        <nav aria-label="Site sections">
            <p class="ui-footer-heading">Sections</p>
            <ul class="ui-footer-list" role="list">
                <?php foreach (ui_nav_items() as $item): ?>
                <li><a href="<?= htmlspecialchars($item['href']) ?>"><?= htmlspecialchars($item['label']) ?></a></li>
                <?php endforeach; ?>
                <li><a href="<?= FULL_BASE_PATH ?>more">More projects &amp; pages</a></li>
            </ul>
        </nav>
        <nav aria-label="Site resources">
            <p class="ui-footer-heading">Resources</p>
            <ul class="ui-footer-list" role="list">
                <li><a href="<?= FULL_BASE_PATH ?>search">Search</a></li>
                <li><a href="<?= FULL_BASE_PATH ?>sitemap">Sitemap</a></li>
                <li><a href="<?= FULL_BASE_PATH ?>blog.xml">Journal RSS</a></li>
                <li><a href="<?= FULL_BASE_PATH ?>updates.xml">Updates RSS</a></li>
                <li><a href="<?= FULL_BASE_PATH ?>privacy">Privacy</a></li>
                <li><a href="<?= FULL_BASE_PATH ?>terms">Terms</a></li>
                <li><a href="<?= FULL_BASE_PATH ?>cookies">Cookies</a></li>
            </ul>
        </nav>
        <nav aria-label="Profiles and reading">
            <p class="ui-footer-heading">Elsewhere</p>
            <?php if (!empty($footerSocials)): ?>
            <ul class="ui-footer-socials" role="list">
                <?php foreach ($footerSocials as $s):
                    $sLabel = htmlspecialchars($s['name'] ?? '', ENT_QUOTES);
                    $sIcon = Socials::iconSvg($s['icon'] ?? 'link', 'ui-footer-social-icon');
                ?>
                <?php if ($s['kind'] === Socials::KIND_POPUP): ?>
                <li><button type="button" class="ui-footer-social-btn" data-x-popup-trigger aria-haspopup="dialog" aria-label="<?= $sLabel ?> (not available)">
                    <?= $sIcon ?>
                    <span class="ui-footer-social-label"><?= $sLabel ?></span>
                </button></li>
                <?php else: ?>
                <li><a href="<?= htmlspecialchars($s['url'] ?? '#', ENT_QUOTES) ?>" target="_blank" rel="noopener noreferrer">
                    <?= $sIcon ?>
                    <span class="ui-footer-social-label"><?= $sLabel ?></span>
                </a></li>
                <?php endif; ?>
                <?php endforeach; ?>
            </ul>
            <?php endif; ?>
            <ul class="ui-footer-list" role="list">
                <li><a href="<?= EBOOK_URL ?>" target="_blank" rel="noopener noreferrer">How to Remain Valuable (ebook)</a></li>
                <li><a href="https://theknowledgeproject.gumroad.com/" target="_blank" rel="noopener noreferrer">Books</a></li>
            </ul>
        </nav>
    </div>
    <?php if ($hampton !== null) ui_render_hampton($hampton); ?>
</footer>
<?php if ($hasPopup): ?>
<div class="ui-x-popup" id="uiXPopup" aria-hidden="true">
    <div class="ui-x-popup-backdrop" data-x-popup-close></div>
    <div class="ui-x-popup-panel" role="dialog" aria-modal="true" aria-labelledby="uiXPopupTitle">
        <button type="button" class="ui-x-popup-close" data-x-popup-close aria-label="Close">×</button>
        <svg class="ui-x-popup-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
        <p class="ui-x-popup-title" id="uiXPopupTitle">oops! no twitter/x!</p>
        <p class="ui-x-popup-text">why? elon's boys randomly banned me without any reason.</p>
        <p class="ui-x-popup-gg">gg....</p>
    </div>
</div>
<?php endif; ?>
<?php /* Menu and interaction handlers must not wait for Cloudflare Rocket Loader, which
   otherwise holds every plain script until after window load (behind the analytics
   tags), leaving the mobile menu dead for the first seconds. */ ?>
<script data-cfasync="false" src="<?= FULL_BASE_PATH ?>assets/js/navigation.js?v=<?= filemtime(__DIR__ . '/../../assets/js/navigation.js') ?>"></script>
<script data-cfasync="false" src="<?= FULL_BASE_PATH ?>assets/js/ui-interactions.js?v=<?= filemtime(__DIR__ . '/../../assets/js/ui-interactions.js') ?>"></script>
<script data-cfasync="false" defer src="<?= FULL_BASE_PATH ?>assets/js/sketch.js?v=<?= filemtime(__DIR__ . '/../../assets/js/sketch.js') ?>"></script>
<script data-cfasync="false" defer src="<?= FULL_BASE_PATH ?>assets/js/marginalia.js?v=<?= filemtime(__DIR__ . '/../../assets/js/marginalia.js') ?>"></script>
<?php ui_scene_boot_script(); ?>
<?php
    }
}

if (!function_exists('ui_sanitize_html')) {
    function ui_sanitize_html(string $html): string
    {
        require_once __DIR__ . '/../../models/HtmlSanitizer.php';
        return HtmlSanitizer::clean($html);
    }
}

if (!function_exists('ui_render_tracker_codes')) {
    function ui_render_tracker_codes(string $baseDir): void
    {
        $phpSelf = $_SERVER['PHP_SELF'] ?? '';
        if (!strpos($phpSelf, 'admin.php')) {
            $trackerFile = $baseDir . '/models/Tracker.php';
            if (file_exists($trackerFile)) {
                require_once $trackerFile;
                $tracker = new Tracker();
                $trackerCodes = $tracker->getActiveTrackerCodes();
                if (is_array($trackerCodes)) {
                    foreach ($trackerCodes as $code) {
                        if (isset($code['code']) && !empty(trim($code['code']))) {
                            $trackerHtml = trim($code['code']);
                            echo $trackerHtml . "\n";
                        }
                    }
                }
            }
        }
    }
}
