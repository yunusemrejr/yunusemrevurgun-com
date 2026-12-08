<?php
/**
 * Public — AI Assisted Math & Physics Papers.
 * A table of contents of the PDFs uploaded from the admin panel: identifier,
 * date and length, the title and abstract read from the PDF, and page 1 drawn
 * as a sheet with as many sheets behind it as the paper is long.
 */
require_once dirname(__DIR__, 2) . '/config/setPath.php';
require_once dirname(__DIR__, 2) . '/views/includes/ui.php';
require_once dirname(__DIR__, 2) . '/views/includes/collection.php';
require_once dirname(__DIR__, 2) . '/models/Papers.php';

$papers = new Papers();
$list = $papers->getAllPapers();

$origin = rtrim(FULL_BASE_PATH, '/');
$sectionUrl = $origin . '/' . Papers::SECTION_PATH;
$modules = array_map(fn($item) => ['title' => (string)$item['title'] !== '' ? (string)$item['title'] : 'Untitled', 'anchor' => 'paper-' . $item['slug']], $list);

$schemaItems = [];
foreach (array_values($list) as $index => $item) {
    $itemUrl = Papers::pageUrl($item);
    $article = [
        '@type' => 'ScholarlyArticle',
        '@id' => $itemUrl . '#paper',
        'headline' => mb_substr((string)$item['title'], 0, 110),
        'name' => (string)$item['title'],
        'url' => $itemUrl,
        'author' => ['@id' => $origin . '/#person'],
        'encoding' => ['@type' => 'MediaObject', 'contentUrl' => Papers::fileUrl($item), 'encodingFormat' => 'application/pdf'],
    ];
    if (trim((string)$item['abstract']) !== '') $article['abstract'] = (string)$item['abstract'];
    $created = strtotime((string)$item['created_at']);
    if ($created !== false) $article['datePublished'] = date('c', $created);
    $cover = Papers::coverUrl($item);
    if ($cover) $article['image'] = $cover;
    $schemaItems[] = ['@type' => 'ListItem', 'position' => $index + 1, 'url' => $itemUrl, 'item' => $article];
}
$schema = '<script type="application/ld+json">' . json_encode(['@context' => 'https://schema.org', '@graph' => [
    ['@type' => 'CollectionPage', '@id' => $sectionUrl, 'url' => $sectionUrl, 'name' => Papers::SECTION_TITLE,
     'description' => 'Math and physics papers Yunus Emre Vurgun writes with AI agents.',
     'author' => ['@id' => $origin . '/#person'],
     'mainEntity' => ['@type' => 'ItemList', 'numberOfItems' => count($schemaItems), 'itemListElement' => $schemaItems]],
    ['@type' => 'BreadcrumbList', 'itemListElement' => [
        ['@type' => 'ListItem', 'position' => 1, 'name' => 'Home', 'item' => $origin . '/'],
        ['@type' => 'ListItem', 'position' => 2, 'name' => 'More', 'item' => $origin . '/more'],
        ['@type' => 'ListItem', 'position' => 3, 'name' => Papers::SECTION_TITLE, 'item' => $sectionUrl],
    ]],
]], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP) . '</script>';

$cssFile = dirname(__DIR__, 2) . '/assets/css/papers.css';
ui_render_head(
    Papers::SECTION_TITLE . ' | Yunus Emre Vurgun',
    'Math and physics papers Yunus Emre Vurgun writes with AI agents, each with its abstract and the full PDF to read or download.',
    [
        '<link rel="stylesheet" href="' . FULL_BASE_PATH . 'assets/css/papers.css?v=' . filemtime($cssFile) . '">',
        $schema,
    ]
);
?>
<body class="ui-collection">
<div class="ui-page">
    <?php ui_render_navbar('more'); ?>

    <main class="ui-main" id="main-content" tabindex="-1">
        <?php ui_render_scene_band(); ?>
        <section class="ui-section">
            <p class="ui-eyebrow">Notebook</p>
            <h1 class="ui-section-title"><?= htmlspecialchars(Papers::SECTION_TITLE) ?></h1>
            <p class="ui-section-text">PDFs I write with AI agents while working through a math or physics question, or trying to understand one.</p>
        </section>

        <section class="ui-section" data-collection>
            <?php if (count($list) > 0): ?>
                <?php if (count($list) > 3) ui_collection_tools($modules); ?>
                <div class="papers-toc">
                    <?php foreach ($list as $item):
                        $title = (string)$item['title'] !== '' ? (string)$item['title'] : 'Untitled';
                        $url = Papers::pageUrl($item);
                        $pages = (int)$item['page_count'];
                        $created = strtotime((string)$item['created_at']);
                        $cover = Papers::coverUrl($item);
                        $coverSize = Papers::coverSize($item);
                        $abstract = trim((string)$item['abstract']);
                    ?>
                        <article class="papers-entry" id="paper-<?= htmlspecialchars($item['slug']) ?>" data-collection-item>
                            <p class="papers-entry-meta">
                                <span class="papers-id"><?= htmlspecialchars($item['identifier']) ?></span>
                                <?php if ($created !== false): ?><time datetime="<?= date('Y-m-d', $created) ?>"><?= date('M j, Y', $created) ?></time><?php endif; ?>
                                <?php if ($pages > 0): ?><span><?= $pages ?> <?= $pages === 1 ? 'page' : 'pages' ?></span><?php endif; ?>
                            </p>
                            <div class="papers-entry-body">
                                <h2 class="ui-feed-title papers-entry-title"><a href="<?= htmlspecialchars($url) ?>"><?= htmlspecialchars($title) ?></a></h2>
                                <?php if ($abstract !== ''): ?>
                                    <p class="papers-entry-abstract"><?= htmlspecialchars($abstract) ?></p>
                                <?php endif; ?>
                                <p class="papers-entry-keys">
                                    <a class="ui-more-link" href="<?= htmlspecialchars($url) ?>">Read the paper <span aria-hidden="true">→</span></a>
                                    <a class="papers-file-link" href="<?= htmlspecialchars(Papers::fileUrl($item)) ?>" download="<?= htmlspecialchars(Papers::downloadName($item)) ?>">PDF, <?= htmlspecialchars(Papers::sizeLabel((int)$item['file_size'])) ?></a>
                                </p>
                            </div>
                            <?php if ($cover): ?>
                                <a class="papers-sheet" data-stack="<?= Papers::stackDepth($pages) ?>" href="<?= htmlspecialchars($url) ?>" tabindex="-1" aria-hidden="true">
                                    <img src="<?= htmlspecialchars($cover) ?>" alt="" loading="lazy" decoding="async"<?php if ($coverSize): ?> width="<?= $coverSize[0] ?>" height="<?= $coverSize[1] ?>"<?php endif; ?>>
                                </a>
                            <?php endif; ?>
                        </article>
                    <?php endforeach; ?>
                </div>
                <div class="ui-collection-empty" data-collection-empty hidden><p>No papers match. Try a shorter phrase or clear the search.</p><button type="button" class="ui-btn ui-btn-secondary" data-collection-reset>Clear search</button></div>
            <?php else: ?>
                <div class="ui-section-empty">
                    <p>No papers yet.</p>
                </div>
            <?php endif; ?>
        </section>
    </main>

    <?php ui_render_footer(); ?>
</div>

<?php ui_render_tracker_codes(dirname(__DIR__, 2)); ?>

</body>
</html>
