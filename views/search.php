<?php
require_once dirname(__DIR__) . '/config/setPath.php';
require_once dirname(__DIR__) . '/models/Search.php';
require_once __DIR__ . '/includes/ui.php';

$query = is_string($_GET['q'] ?? null) ? trim($_GET['q']) : '';
$type = is_string($_GET['type'] ?? null) ? trim($_GET['type']) : 'all';

$search = new Search();
$sanitizedQuery = $search->sanitizeSearchQuery($query);
$isValidQuery = ($sanitizedQuery !== false);
$results = [];
$totalResults = 0;

if ($isValidQuery && strlen($sanitizedQuery) >= 2) {
    if ($type === 'blog') {
        $items = $search->formatSearchResults($search->searchBlogPosts($sanitizedQuery), 'blog');
        $results['blog'] = $items;
        $totalResults = count($items);
    } elseif ($type === 'updates') {
        $items = $search->formatSearchResults($search->searchUpdates($sanitizedQuery), 'updates');
        $results['updates'] = $items;
        $totalResults = count($items);
    } elseif ($type === 'portfolio') {
        $items = $search->formatSearchResults($search->searchPortfolio($sanitizedQuery), 'portfolio');
        $results['portfolio'] = $items;
        $totalResults = count($items);
    } else {
        $global = $search->globalSearch($sanitizedQuery);
        $results = [
            'blog' => $search->formatSearchResults($global['blog'], 'blog'),
            'updates' => $search->formatSearchResults($global['updates'], 'updates'),
            'portfolio' => $search->formatSearchResults($global['portfolio'], 'portfolio'),
        ];
        $totalResults = count($results['blog']) + count($results['updates']) + count($results['portfolio']);
    }
}

ui_render_head(
    'Search' . (!empty($query) ? ' — ' . $query : '') . ' | Yunus Emre Vurgun',
    'Search results across blog posts, updates, and portfolio of Yunus Emre Vurgun.',
    // WHY noindex,follow: the result set is thin, near-duplicate content and every
    // ?q= variant is a separate crawlable URL. follow keeps the equity flowing to
    // the real pages it points at.
    ['robots' => 'noindex,follow']
);
?>
<body>
<div class="ui-page">
    <?php ui_render_navbar(); ?>

    <main class="ui-main" id="main-content" tabindex="-1">
        <section class="ui-section">
            <p class="ui-eyebrow">Search</p>
            <h1 class="ui-section-title">Find Content</h1>
        </section>

        <section class="ui-section">
            <form class="ui-search-form" action="<?= FULL_BASE_PATH ?>search" method="get">
                <input class="ui-input" type="text" name="q" aria-label="Search the site" placeholder="Search..." value="<?= htmlspecialchars($query) ?>" required>
                <button class="ui-btn ui-btn-secondary" type="submit">Search</button>
            </form>

            <div class="ui-tags">
                <a class="ui-tag<?= $type === 'all' ? ' is-active' : '' ?>" href="<?= FULL_BASE_PATH ?>search?q=<?= urlencode($query) ?>&type=all">All</a>
                <a class="ui-tag<?= $type === 'blog' ? ' is-active' : '' ?>" href="<?= FULL_BASE_PATH ?>search?q=<?= urlencode($query) ?>&type=blog">Blog</a>
                <a class="ui-tag<?= $type === 'updates' ? ' is-active' : '' ?>" href="<?= FULL_BASE_PATH ?>search?q=<?= urlencode($query) ?>&type=updates">Updates</a>
                <a class="ui-tag<?= $type === 'portfolio' ? ' is-active' : '' ?>" href="<?= FULL_BASE_PATH ?>search?q=<?= urlencode($query) ?>&type=portfolio">Portfolio</a>
            </div>

            <?php if (empty($query)): ?>
                <div class="ui-empty">Enter a search term to begin. <nav aria-label="Browse sections"><a href="<?= FULL_BASE_PATH ?>blog">Blog</a> · <a href="<?= FULL_BASE_PATH ?>updates">Updates</a> · <a href="<?= FULL_BASE_PATH ?>portfolio">Portfolio</a></nav></div>
            <?php elseif (!$isValidQuery): ?>
                <div class="ui-empty">Invalid query. Use 2-60 letters, numbers, or spaces.</div>
            <?php elseif ($totalResults === 0): ?>
                <div class="ui-empty">No results found for "<?= htmlspecialchars($sanitizedQuery) ?>". <nav aria-label="Browse sections"><a href="<?= FULL_BASE_PATH ?>blog">Blog</a> · <a href="<?= FULL_BASE_PATH ?>updates">Updates</a> · <a href="<?= FULL_BASE_PATH ?>portfolio">Portfolio</a></nav></div>
                <?php ui_render_ebook_line('search'); ?>
            <?php else: ?>
                <p class="ui-search-count">
                    Found <?= $totalResults ?> result<?= $totalResults === 1 ? '' : 's' ?> for "<?= htmlspecialchars($sanitizedQuery) ?>".
                </p>

                <?php if (($type === 'all' || $type === 'blog') && !empty($results['blog'])): ?>
                    <div class="ui-result-group">
                    <h2 class="ui-section-subtitle">Blog</h2>
                    <ul class="ui-reading-list" role="list">
                        <?php foreach ($results['blog'] as $item): ?>
                            <li><a href="<?= htmlspecialchars($item['url']) ?>">
                                <span><span class="ui-reading-title"><?= htmlspecialchars(html_entity_decode($item['title']), ENT_QUOTES) ?></span><span class="ui-reading-excerpt"><?= htmlspecialchars(mb_substr(strip_tags(html_entity_decode($item['excerpt'] ?? '')), 0, 140)) ?>...</span></span>
                            </a></li>
                        <?php endforeach; ?>
                    </ul>
                    </div>
                <?php endif; ?>

                <?php if (($type === 'all' || $type === 'updates') && !empty($results['updates'])): ?>
                    <div class="ui-result-group">
                    <h2 class="ui-section-subtitle">Updates</h2>
                    <ul class="ui-reading-list" role="list">
                        <?php foreach ($results['updates'] as $item): ?>
                            <li><a href="<?= FULL_BASE_PATH . 'updates/' . intval($item['id']) ?>">
                                <span><span class="ui-reading-title"><?= htmlspecialchars(html_entity_decode($item['title']), ENT_QUOTES) ?></span><span class="ui-reading-excerpt"><?= htmlspecialchars(mb_substr(strip_tags(html_entity_decode($item['content'] ?? '')), 0, 140)) ?>...</span></span>
                            </a></li>
                        <?php endforeach; ?>
                    </ul>
                    </div>
                <?php endif; ?>

                <?php if (($type === 'all' || $type === 'portfolio') && !empty($results['portfolio'])): ?>
                    <div class="ui-result-group">
                    <h2 class="ui-section-subtitle">Portfolio</h2>
                    <ul class="ui-reading-list" role="list">
                        <?php foreach ($results['portfolio'] as $item): ?>
                            <li><a href="<?= FULL_BASE_PATH ?>portfolio#project-<?= (int)$item['id'] ?>">
                                <span><span class="ui-reading-title"><?= htmlspecialchars(html_entity_decode($item['title']), ENT_QUOTES) ?></span><span class="ui-reading-excerpt"><?= htmlspecialchars(mb_substr(strip_tags(html_entity_decode($item['description'] ?? '')), 0, 140)) ?>...</span></span>
                            </a></li>
                        <?php endforeach; ?>
                    </ul>
                    </div>
                <?php endif; ?>
            <?php endif; ?>
        </section>
    </main>

    <?php ui_render_footer(); ?>
</div>
<?php ui_render_tracker_codes(dirname(__DIR__)); ?>

</body>
</html>
