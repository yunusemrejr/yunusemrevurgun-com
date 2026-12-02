<?php
// Get the project root directory using __DIR__

require_once dirname(__DIR__, 2) . '/config/setPath.php';

//prevent direct access to this file
if (basename($_SERVER['PHP_SELF']) === basename(__FILE__)) {
    header('Location: ' . FULL_BASE_PATH);
    exit;
}

// Enforce admin authentication
require_once __DIR__ . '/includes/verify.php';
require_once __DIR__ . '/../../models/Auth.php';
Auth::checkLogin();

require_once __DIR__ . '/../../models/Search.php';

// Get search parameters
$query = isset($_GET['q']) ? trim($_GET['q']) : '';
$type = isset($_GET['type']) ? trim($_GET['type']) : 'all';

// Initialize search model
$search = new Search();

// Perform search based on type with admin mode enabled
$results = [];
$page = "search";
$pageTitle = "Search";

$totalResults = 0;

if (!empty($query) && strlen($query) >= 2) {
    switch ($type) {
        case 'blog':
            $blogResults = $search->searchBlogPosts($query, true);
            $results['blog'] = $search->formatSearchResults($blogResults, 'blog', true);
            $totalResults = count($results['blog']);
            break;
            
        case 'updates':
            $updatesResults = $search->searchUpdates($query, true);
            $results['updates'] = $search->formatSearchResults($updatesResults, 'updates', true);
            $totalResults = count($results['updates']);
            break;
            
        case 'portfolio':
            $portfolioResults = $search->searchPortfolio($query, true);
            $results['portfolio'] = $search->formatSearchResults($portfolioResults, 'portfolio', true);
            $totalResults = count($results['portfolio']);
            break;
            
        default:
            // Global search across all content types
            $globalResults = $search->globalSearch($query, true);
            $results = [
                'blog' => $search->formatSearchResults($globalResults['blog'], 'blog', true),
                'updates' => $search->formatSearchResults($globalResults['updates'], 'updates', true),
                'portfolio' => $search->formatSearchResults($globalResults['portfolio'], 'portfolio', true)
            ];
            $totalResults = count($results['blog']) + count($results['updates']) + count($results['portfolio']);
            break;
    }
}

// Include admin header
include __DIR__ . '/includes/header.php';

$searchTypes = ['all' => 'All', 'blog' => 'Blog', 'updates' => 'Updates', 'portfolio' => 'Portfolio'];
$searchGroups = [
    'blog' => ['title' => 'Blog posts', 'live' => 'is_published', 'on' => 'Published', 'off' => 'Draft', 'view' => fn($r) => isset($r['slug']) ? FULL_BASE_PATH . 'blog/' . rawurlencode($r['slug']) : null],
    'updates' => ['title' => 'Updates', 'live' => 'is_published', 'on' => 'Published', 'off' => 'Draft', 'view' => fn($r) => FULL_BASE_PATH . 'updates'],
    'portfolio' => ['title' => 'Portfolio', 'live' => 'is_visible', 'on' => 'Visible', 'off' => 'Hidden', 'view' => fn($r) => FULL_BASE_PATH . 'portfolio'],
];
$e = static fn($v): string => htmlspecialchars((string)$v, ENT_QUOTES, 'UTF-8');
?>
    <?php if ($query === '' || strlen($query) < 2): ?>
        <div class="search-empty"><p>Type at least two characters in the search field.</p></div>
    <?php elseif ($totalResults === 0): ?>
        <div class="search-empty"><p>Nothing found for &ldquo;<?= $e($query) ?>&rdquo;.</p></div>
    <?php else: ?>
        <div class="search-bar">
            <p class="search-found"><strong><?= (int)$totalResults ?></strong> result<?= $totalResults !== 1 ? 's' : '' ?> for &ldquo;<?= $e($query) ?>&rdquo;</p>
            <nav class="search-types" aria-label="Result type">
                <?php foreach ($searchTypes as $key => $label): ?>
                    <a href="<?= FULL_BASE_PATH ?>admin/search?q=<?= urlencode($query) ?><?= $key === 'all' ? '' : '&amp;type=' . $key ?>"<?= $type === $key || ($key === 'all' && !isset($searchTypes[$type])) ? ' aria-current="true"' : '' ?>><?= $label ?></a>
                <?php endforeach; ?>
            </nav>
        </div>

        <?php foreach ($searchGroups as $key => $group): ?>
            <?php if (($type === 'all' || $type === $key) && !empty($results[$key])): ?>
                <section class="search-section" aria-labelledby="search-<?= $key ?>">
                    <h2 class="search-section-title" id="search-<?= $key ?>"><?= $group['title'] ?></h2>
                    <div class="admin-list admin-table-scroll">
                        <table class="admin-table">
                            <thead>
                                <tr><th>Title</th><th>Status</th><th>Created</th><th><span class="visually-hidden">Actions</span></th></tr>
                            </thead>
                            <tbody>
                                <?php foreach ($results[$key] as $row): $viewUrl = $group['view']($row); ?>
                                    <tr>
                                        <td><strong><?= $e($row['title'] ?? '') ?></strong></td>
                                        <td><span class="admin-badge admin-badge-<?= !empty($row[$group['live']]) ? 'success' : 'warning' ?>"><?= !empty($row[$group['live']]) ? $group['on'] : $group['off'] ?></span></td>
                                        <td class="admin-nowrap"><?= !empty($row['created_at']) ? $e(date('M j, Y', strtotime($row['created_at']))) : '' ?></td>
                                        <td>
                                            <div class="search-actions">
                                                <a href="<?= $e($row['url'] ?? '') ?>" class="admin-btn admin-btn-primary admin-btn-sm">Edit</a>
                                                <?php if ($viewUrl): ?>
                                                    <a href="<?= $e($viewUrl) ?>" class="admin-btn admin-btn-secondary admin-btn-sm" target="_blank" rel="noopener noreferrer">View</a>
                                                <?php endif; ?>
                                            </div>
                                        </td>
                                    </tr>
                                <?php endforeach; ?>
                            </tbody>
                        </table>
                    </div>
                </section>
            <?php endif; ?>
        <?php endforeach; ?>
    <?php endif; ?>
<?php
// Include admin footer
include __DIR__ . '/includes/footer.php';
?>
