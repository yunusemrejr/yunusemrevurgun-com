<?php
require_once __DIR__ . '/../../../config/setPath.php';

require_once __DIR__ . '/../../../global.php';
restrictDirectAccess();

require_once __DIR__ . '/../../../models/Auth.php';
require_once __DIR__ . '/../../../models/Blog.php';
require_once __DIR__ . '/../includes/pagination.php';
require_once __DIR__ . '/../partials/helpers.php';
Auth::checkLogin();

$blog = new Blog();

// Delete: POST with CSRF. A form submit redirects back with a flash; a script request gets JSON.
if ($_SERVER['REQUEST_METHOD'] === 'POST' && ($_POST['delete'] ?? '') === 'yes') {
    $wantsJson = strtolower($_SERVER['HTTP_X_REQUESTED_WITH'] ?? '') === 'xmlhttprequest'
        || str_contains($_SERVER['HTTP_ACCEPT'] ?? '', 'application/json');
    $token = $_POST['csrf_token'] ?? $_SERVER['HTTP_X_CSRF_TOKEN'] ?? null;
    $postId = filter_var($_POST['id'] ?? null, FILTER_VALIDATE_INT);
    if (!is_string($token) || !isset($_SESSION['csrf_token']) || !hash_equals($_SESSION['csrf_token'], $token)) {
        $ok = false;
        $message = 'Your security token expired. Reload the page and try again.';
    } elseif ($postId === false || $postId < 1) {
        $ok = false;
        $message = 'No post was chosen.';
    } else {
        $ok = (bool)$blog->deletePost($postId);
        $message = $ok ? 'Post deleted.' : 'The post could not be deleted.';
    }
    if ($wantsJson) {
        header('Content-Type: application/json');
        echo json_encode(['success' => $ok, 'message' => $message]);
        exit;
    }
    adminFlash($ok ? 'success' : 'error', $message);
    header('Location: ' . FULL_BASE_PATH . 'admin/blog', true, 303);
    exit;
}

// Pagination settings
$itemsPerPage = 10;
$currentPage = isset($_GET['page']) ? max(1, intval($_GET['page'])) : 1;
$offset = ($currentPage - 1) * $itemsPerPage;

// Get paginated posts
$posts = $blog->getPaginatedPosts($offset, $itemsPerPage);
$totalPosts = $blog->getTotalPosts();
$totalPages = ceil($totalPosts / $itemsPerPage);

$page = 'blog';
$pageTitle = 'Blog Posts';
$actionButton = '<a href="' . adminH(FULL_BASE_PATH . 'admin/blog/create') . '" class="admin-btn admin-btn-primary"><i class="bi bi-plus-lg" aria-hidden="true"></i>New post</a>';

include __DIR__ . '/../includes/header.php';
adminRenderFlash();
?>

<?php if (!$posts): ?>
    <?= adminEmptyState('journal-text', 'No blog posts yet.', FULL_BASE_PATH . 'admin/blog/create', 'Write the first post') ?>
<?php else: ?>
    <div class="admin-list">
        <table class="admin-table admin-table-stack">
            <thead>
                <tr>
                    <th scope="col">Title</th>
                    <th scope="col">Status</th>
                    <th scope="col">Created</th>
                    <th scope="col"><span class="visually-hidden">Actions</span></th>
                </tr>
            </thead>
            <tbody>
                <?php foreach ($posts as $post):
                    $postId = (int)$post['id'];
                    $excerpt = (string)($post['excerpt'] ?? '');
                    $slug = (string)($post['slug'] ?? '');
                    ?>
                <tr data-post-id="<?= $postId ?>">
                    <td class="admin-cell-title">
                        <strong><?= adminH($post['title'] ?? '') ?></strong>
                        <?php if ($excerpt !== ''): ?>
                            <small><?= adminH(mb_strimwidth($excerpt, 0, 100, '...', 'UTF-8')) ?></small>
                        <?php endif; ?>
                    </td>
                    <td data-label="Status">
                        <?php if (($post['status'] ?? '') === 'published'): ?>
                            <span class="admin-badge admin-badge-success">Published</span>
                        <?php else: ?>
                            <span class="admin-badge admin-badge-warning">Draft</span>
                        <?php endif; ?>
                    </td>
                    <td class="admin-nowrap" data-label="Created"><?= !empty($post['created_at']) ? adminH(date('M d, Y', strtotime($post['created_at']))) : 'N/A' ?></td>
                    <td class="admin-cell-actions">
                        <div class="admin-action-buttons">
                            <?php if ($slug !== ''): ?>
                            <a href="<?= adminH(FULL_BASE_PATH . 'blog/' . rawurlencode($slug)) ?>" class="admin-btn admin-btn-sm" target="_blank" rel="noopener noreferrer">
                                <i class="bi bi-eye" aria-hidden="true"></i>View<span class="visually-hidden">: <?= adminH($post['title'] ?? '') ?></span>
                            </a>
                            <?php endif; ?>
                            <a href="<?= adminH(FULL_BASE_PATH . 'admin/blog/edit?id=' . $postId) ?>" class="admin-btn admin-btn-sm">
                                <i class="bi bi-pencil" aria-hidden="true"></i>Edit<span class="visually-hidden">: <?= adminH($post['title'] ?? '') ?></span>
                            </a>
                            <?= adminDeleteForm(FULL_BASE_PATH . 'admin/blog', ['delete' => 'yes', 'id' => $postId], 'this post') ?>
                        </div>
                    </td>
                </tr>
                <?php endforeach; ?>
            </tbody>
        </table>
    </div>

    <div class="admin-pagination-wrap">
        <?= renderPagination($currentPage, $totalPages, FULL_BASE_PATH . 'admin/blog') ?>
    </div>
<?php endif; ?>

<?php include __DIR__ . '/../includes/footer.php'; ?>
