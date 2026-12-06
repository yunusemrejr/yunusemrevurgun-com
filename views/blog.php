<?php
require_once dirname(__DIR__) . '/config/setPath.php';
require_once dirname(__DIR__) . '/models/Blog.php';
require_once __DIR__ . '/includes/ui.php';

$blog = new Blog();
$postsPerPage = 10;
$currentPage = isset($_GET['page']) ? max(1, intval($_GET['page'])) : 1;
$totalPosts = $blog->getTotalPublishedPosts();
$totalPages = max(1, (int) ceil($totalPosts / $postsPerPage));
if ($currentPage > $totalPages) {
    require __DIR__ . '/404.php';
    return;
}
$offset = ($currentPage - 1) * $postsPerPage;
$posts = $blog->getPosts($offset, $postsPerPage);

$canonicalParams = [];
if ($currentPage > 1) $canonicalParams['page'] = $currentPage;
$pageMeta = ['canonical' => FULL_BASE_PATH . 'blog' . ($canonicalParams ? '?' . http_build_query($canonicalParams) : '')];
if ($currentPage === 1 && ($blogFresh = seo_newest_stamp($posts, ['updated_at', 'created_at'])) !== null) {
    $pageMeta['date_modified'] = $blogFresh;
}
if ($totalPages > 1) {
    if ($currentPage > 1) {
        $pageMeta[] = '<link rel="prev" href="' . FULL_BASE_PATH . 'blog?page=' . ($currentPage - 1) . '">';
    }
    if ($currentPage < $totalPages) {
        $pageMeta[] = '<link rel="next" href="' . FULL_BASE_PATH . 'blog?page=' . ($currentPage + 1) . '">';
    }
}

// Structured data for the archive: a CollectionPage whose ItemList is this page's slice of the journal
// (positions continue across pages), plus the breadcrumb trail.
if ($posts) {
    $origin = seo_origin();
    $listUrl = $origin . '/blog' . ($currentPage > 1 ? '?page=' . $currentPage : '');
    $listItems = [];
    foreach ($posts as $i => $listed) {
        $listItems[] = [
            '@type' => 'ListItem',
            'position' => $offset + $i + 1,
            'url' => $origin . '/blog/' . rawurlencode((string)($listed['slug'] ?? '')),
            'name' => (string)($listed['title'] ?? ''),
        ];
    }
    $pageMeta[] = seo_script([
        [
            '@type' => 'CollectionPage',
            '@id' => $listUrl . '#collection',
            'url' => $listUrl,
            'name' => 'Blog',
            'isPartOf' => ['@id' => $origin . '/#website'],
            'author' => ['@id' => $origin . '/#person'],
            'mainEntity' => ['@type' => 'ItemList', 'numberOfItems' => (int)$totalPosts, 'itemListElement' => $listItems],
        ],
        seo_breadcrumbs([['Home', $origin . '/'], ['Blog', $origin . '/blog']]),
    ]);
}

$blogPageContext = $currentPage > 1 ? 'Page ' . $currentPage . ' of ' . $totalPages : '';
// The page number goes first, before any descriptive tail: seo_title() would otherwise
// spend the 60-character budget on the tagline and cut "Page 2 of 5" off the end.
$blogTitle = $blogPageContext !== ''
    ? seo_title('Blog — ' . $blogPageContext, ' | Yunus Emre Vurgun')
    : seo_title('Blog: Long-Form Notes on AI and Software Architecture');
$blogDescription = 'Long-form notes by Yunus Emre Vurgun (Yemre) on AI capability trends, model releases, free internet access, software architecture and post-code engineering.';
if ($blogPageContext !== '') {
    $blogDescription = seo_description($blogDescription . ' ' . $blogPageContext . '.', 155);
}
ui_render_head($blogTitle, $blogDescription, $pageMeta);
?>
<body>
<div class="ui-page">
    <?php ui_render_navbar('Journal'); ?>

    <main class="ui-main" id="main-content" tabindex="-1">
    <?php ui_render_scene_band(); ?>
        <section class="ui-section">
            <p class="ui-eyebrow">Journal</p>
            <h1 class="ui-section-title">Blog</h1>
            <p class="ui-section-text">Long-form notes, architecture logs, and technical writing.</p>
        </section>

        <section class="ui-section">
            <form class="ui-search-form" action="<?= FULL_BASE_PATH ?>search" method="get">
                <input class="ui-input" type="text" name="q" aria-label="Search blog posts" placeholder="Search blog posts..." required>
                <input type="hidden" name="type" value="blog">
                <button class="ui-btn ui-btn-secondary" type="submit">Search</button>
            </form>

            <?php if (empty($posts)): ?>
                <div class="ui-empty">No blog posts available yet.</div>
            <?php else: ?>
                <div class="ui-feed-list">
                    <?php foreach ($posts as $post):
                        $excerpt = seo_post_excerpt($post);
                        $excerpt = mb_strlen($excerpt) > 220 ? rtrim(mb_substr($excerpt, 0, 220)) . '…' : $excerpt;
                        ?>
                        <article class="ui-feed-card">
                            <a href="<?= FULL_BASE_PATH . 'blog/' . urlencode($post['slug']) ?>" style="display: block;">
                                <h2 class="ui-feed-title"><?= htmlspecialchars($post['title']) ?></h2>
                                <p class="ui-feed-meta"><?= date('F j, Y', strtotime($post['created_at'] ?? 'now')) ?></p>
                                <p class="ui-feed-text"><?= htmlspecialchars($excerpt) ?></p>
                            </a>
                        </article>
                    <?php endforeach; ?>
                </div>

                <?php ui_render_ebook_line('blog-index'); ?>

                <?php if ($totalPages > 1): ?>
                    <nav class="ui-pagination" aria-label="Blog pagination">
                        <?php if ($currentPage > 1): ?>
                            <a class="ui-page-link" href="<?= FULL_BASE_PATH ?>blog?page=<?= $currentPage - 1 ?>">Previous</a>
                        <?php else: ?>
                            <span class="ui-page-link is-disabled">Previous</span>
                        <?php endif; ?>
                        <?php for ($i = 1; $i <= $totalPages; $i++): ?>
                            <a class="ui-page-link<?= $i === $currentPage ? ' is-active' : '' ?>"<?= $i === $currentPage ? ' aria-current="page"' : '' ?> href="<?= FULL_BASE_PATH ?>blog?page=<?= $i ?>"><?= $i ?></a>
                        <?php endfor; ?>
                        <?php if ($currentPage < $totalPages): ?>
                            <a class="ui-page-link" href="<?= FULL_BASE_PATH ?>blog?page=<?= $currentPage + 1 ?>">Next</a>
                        <?php else: ?>
                            <span class="ui-page-link is-disabled">Next</span>
                        <?php endif; ?>
                    </nav>
                <?php endif; ?>
            <?php endif; ?>
        </section>
    </main>

    <?php ui_render_footer(); ?>
</div>
<?php ui_render_tracker_codes(dirname(__DIR__)); ?>

</body>
</html>
