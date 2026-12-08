<?php
/**
 * Public — one paper at /papers/<slug>.
 * The page carries the search metadata (title, description, Scholar citation
 * tags, ScholarlyArticle JSON-LD, page 1 as the share image); wide screens get
 * the PDF in a reader beside the abstract, phones get page 1 linking to it.
 */
require_once dirname(__DIR__, 2) . '/config/setPath.php';
require_once dirname(__DIR__, 2) . '/views/includes/ui.php';
require_once dirname(__DIR__, 2) . '/views/includes/seo.php';
require_once dirname(__DIR__, 2) . '/models/Papers.php';

$paper = $GLOBALS['current_paper'] ?? null;
if (!is_array($paper) || (string)($paper['slug'] ?? '') === '' || Papers::storedFilePath($paper['filename'] ?? null) === false) {
    if (is_array($paper)) error_log('Paper file missing for slug: ' . ($paper['slug'] ?? '?'));
    http_response_code(404);
    require_once dirname(__DIR__, 2) . '/views/404.php';
    return;
}

$origin = rtrim(FULL_BASE_PATH, '/');
$sectionUrl = $origin . '/' . Papers::SECTION_PATH;
$title = trim((string)$paper['title']);
if ($title === '') $title = 'Untitled';
$abstract = trim((string)$paper['abstract']);
$description = Papers::metaDescription($paper);
$pageUrl = Papers::pageUrl($paper);
$fileUrl = Papers::fileUrl($paper);
$cover = Papers::coverUrl($paper);
$coverSize = Papers::coverSize($paper);
$pages = (int)$paper['page_count'];
$sizeLabel = Papers::sizeLabel((int)$paper['file_size']);
$created = strtotime((string)$paper['created_at']) ?: time();
$modified = strtotime((string)($paper['updated_at'] ?? '')) ?: $created;

$article = [
    '@type' => 'ScholarlyArticle',
    '@id' => $pageUrl . '#paper',
    'headline' => mb_substr($title, 0, 110),
    'name' => $title,
    'description' => $description,
    'author' => ['@type' => 'Person', '@id' => $origin . '/#person', 'name' => 'Yunus Emre Vurgun', 'url' => $origin . '/about'],
    'datePublished' => date('c', $created),
    'dateModified' => date('c', $modified),
    'url' => $pageUrl,
    'mainEntityOfPage' => $pageUrl,
    'isPartOf' => ['@type' => 'CollectionPage', '@id' => $sectionUrl, 'name' => Papers::SECTION_TITLE],
    'isAccessibleForFree' => true,
    'encoding' => ['@type' => 'MediaObject', 'contentUrl' => $fileUrl, 'encodingFormat' => 'application/pdf', 'contentSize' => $sizeLabel],
];
if ($abstract !== '') $article['abstract'] = $abstract;
if ($pages > 0) { $article['pageStart'] = 1; $article['pageEnd'] = $pages; }
if ($cover) $article['image'] = $cover;
$schema = ['@context' => 'https://schema.org', '@graph' => [
    $article,
    ['@type' => 'BreadcrumbList', 'itemListElement' => [
        ['@type' => 'ListItem', 'position' => 1, 'name' => 'Home', 'item' => $origin . '/'],
        ['@type' => 'ListItem', 'position' => 2, 'name' => Papers::SECTION_TITLE, 'item' => $sectionUrl],
        ['@type' => 'ListItem', 'position' => 3, 'name' => $title, 'item' => $pageUrl],
    ]],
]];

$attr = fn(string $value): string => htmlspecialchars($value, ENT_QUOTES);
$pageMeta = [
    'og_type' => 'article',
    'canonical' => $pageUrl,
    '<link rel="stylesheet" href="' . FULL_BASE_PATH . 'assets/css/papers.css?v=' . filemtime(dirname(__DIR__, 2) . '/assets/css/papers.css') . '">',
    '<meta name="author" content="Yunus Emre Vurgun">',
    '<meta property="article:published_time" content="' . date('c', $created) . '">',
    '<meta property="article:modified_time" content="' . date('c', $modified) . '">',
    '<meta property="article:section" content="' . $attr(Papers::SECTION_TITLE) . '">',
    // Highwire tags: how Google Scholar finds a paper and its PDF.
    '<meta name="citation_title" content="' . $attr($title) . '">',
    '<meta name="citation_author" content="Vurgun, Yunus Emre">',
    '<meta name="citation_publication_date" content="' . date('Y/m/d', $created) . '">',
    '<meta name="citation_pdf_url" content="' . $attr($fileUrl) . '">',
    '<meta name="citation_abstract_html_url" content="' . $attr($pageUrl) . '">',
    '<script type="application/ld+json">' . json_encode($schema, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP) . '</script>',
];
if ($cover) {
    $pageMeta['og_image'] = $cover;
    $pageMeta['og_image_alt'] = 'Page 1 of ' . $title;
}

ui_render_head(seo_title($title, ' | Yunus Emre Vurgun'), $description, $pageMeta);

$paragraphs = $abstract === '' ? [] : preg_split('/\n\s*\n/u', $abstract);
$neighbours = array_filter(['Newer' => $paper['newer'] ?? null, 'Older' => $paper['older'] ?? null]);
?>
<body class="papers-paper">
<div class="ui-page">
    <?php ui_render_navbar('more'); ?>

    <main class="ui-main" id="main-content" tabindex="-1">
        <?php ui_render_breadcrumbs([['label' => 'Home', 'url' => '/'], ['label' => 'Papers', 'url' => '/' . Papers::SECTION_PATH], ['label' => $title, 'url' => null]]); ?>
        <article class="papers-article">
            <header class="ui-section papers-head">
                <p class="ui-eyebrow"><?= htmlspecialchars($paper['identifier']) ?></p>
                <h1 class="ui-section-title"><?= htmlspecialchars($title) ?></h1>
                <p class="papers-byline">
                    <span>Yunus Emre Vurgun, with AI agents</span>
                    <time datetime="<?= date('Y-m-d', $created) ?>"><?= date('F j, Y', $created) ?></time>
                    <?php if ($pages > 0): ?><span><?= $pages ?> <?= $pages === 1 ? 'page' : 'pages' ?></span><?php endif; ?>
                </p>
                <p class="papers-actions">
                    <a class="ui-btn ui-btn-primary" href="<?= htmlspecialchars($fileUrl) ?>">Open the PDF</a>
                    <a class="ui-btn ui-btn-secondary" href="<?= htmlspecialchars($fileUrl) ?>" download="<?= htmlspecialchars(Papers::downloadName($paper)) ?>">Download, <?= htmlspecialchars($sizeLabel) ?></a>
                </p>
            </header>

            <div class="papers-body">
                <?php if ($paragraphs): ?>
                    <section class="papers-abstract" aria-labelledby="papers-abstract-title">
                        <h2 class="papers-abstract-title" id="papers-abstract-title">Abstract</h2>
                        <?php foreach ($paragraphs as $paragraph): ?>
                            <p><?= nl2br(htmlspecialchars(trim($paragraph)), false) ?></p>
                        <?php endforeach; ?>
                    </section>
                <?php endif; ?>

                <div class="papers-reader" data-pdf="<?= htmlspecialchars($fileUrl) ?>" data-title="<?= htmlspecialchars('PDF of ' . $title) ?>">
                    <?php if ($cover): ?>
                        <a class="papers-sheet papers-sheet--page" data-stack="<?= Papers::stackDepth($pages) ?>" href="<?= htmlspecialchars($fileUrl) ?>">
                            <img src="<?= htmlspecialchars($cover) ?>" alt="<?= htmlspecialchars('Page 1 of ' . $title . '. Opens the PDF.') ?>" decoding="async"<?php if ($coverSize): ?> width="<?= $coverSize[0] ?>" height="<?= $coverSize[1] ?>"<?php endif; ?>>
                        </a>
                    <?php endif; ?>
                </div>
            </div>
        </article>

        <nav class="ui-share-bar papers-trail" aria-label="More papers">
            <a class="ui-share-back" href="<?= htmlspecialchars($sectionUrl) ?>"><span aria-hidden="true">←</span> All papers</a>
            <?php if ($neighbours): ?>
                <div class="papers-neighbours">
                    <?php foreach ($neighbours as $label => $other): ?>
                        <a href="<?= htmlspecialchars(Papers::pageUrl($other)) ?>"><span class="papers-neighbour-label"><?= $label ?> paper</span> <?= htmlspecialchars(trim((string)($other['title'] ?? '')) !== '' ? (string)$other['title'] : 'Untitled') ?></a>
                    <?php endforeach; ?>
                </div>
            <?php endif; ?>
        </nav>
    </main>

    <?php ui_render_footer(); ?>
</div>
<script>
// Wide screens read the PDF in place; phone browsers render PDFs poorly in frames, so they keep page 1 as a link.
(() => {
    const reader = document.querySelector('.papers-reader');
    const wide = matchMedia('(min-width: 1000px)');
    if (!reader) return;
    const mount = () => {
        if (!wide.matches || reader.querySelector('iframe')) return;
        const frame = document.createElement('iframe');
        frame.src = reader.dataset.pdf + '#view=FitH';
        frame.title = reader.dataset.title;
        frame.className = 'papers-reader-frame';
        reader.replaceChildren(frame);
        reader.classList.add('is-reading');
    };
    mount();
    wide.addEventListener('change', mount);
})();
</script>
<?php ui_render_tracker_codes(dirname(__DIR__, 2)); ?>

</body>
</html>
