<?php
/**
 * Admin — Random Memories for Random People (RMRP)
 * CRUD list for the public /rmrp page. Sibling of the Updates admin.
 */
require_once dirname(__DIR__, 3) . '/config/setPath.php';

require_once dirname(__DIR__, 3) . '/global.php';
restrictDirectAccess();
verifyAdminAction();
require_once dirname(__DIR__, 3) . '/models/Auth.php';
require_once dirname(__DIR__, 3) . '/models/Rmrp.php';
require_once __DIR__ . '/../includes/pagination.php';
require_once __DIR__ . '/../partials/helpers.php';
Auth::checkLogin();

$rmrp = new Rmrp();

// Delete from the list: POST with CSRF, then redirect so a reload never resends it.
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['delete']) && is_numeric($_POST['delete'])) {
    $token = (string)($_POST['csrf_token'] ?? '');
    if (!isset($_SESSION['csrf_token']) || !hash_equals($_SESSION['csrf_token'], $token)) {
        adminFlash('error', 'Invalid security token. Please refresh and try again.');
    } elseif ($rmrp->deleteMemory((int)$_POST['delete'])) {
        adminFlash('success', 'Memory deleted.');
    } else {
        adminFlash('error', 'Failed to delete memory.');
    }
    header('Location: ' . FULL_BASE_PATH . 'admin/rmrp');
    exit;
}

$itemsPerPage = 10;
$totalMemories = (int)$rmrp->getTotalMemories();
$totalPages = max(1, (int)ceil($totalMemories / $itemsPerPage));
$currentPage = min($totalPages, max(1, (int)($_GET['page'] ?? 1)));
$allMemories = $rmrp->getPaginatedMemories(($currentPage - 1) * $itemsPerPage, $itemsPerPage);

$page = 'rmrp';
$pageTitle = 'Random Memories';
$pageHeader = '<div class="admin-page-header"><div class="admin-page-actions">'
    . '<a href="' . adminH(FULL_BASE_PATH . 'admin/rmrp/create') . '" class="admin-btn admin-btn-primary"><i class="bi bi-plus-lg" aria-hidden="true"></i>New memory</a>'
    . '</div></div>';

include __DIR__ . '/../includes/header.php';
?>

<?php adminRenderFlash(); ?>

<?php if (count($allMemories) > 0): ?>
    <div class="admin-list">
        <table class="admin-table admin-table-stack rmrp-table">
            <caption class="visually-hidden">Random memories, newest first</caption>
            <thead>
                <tr>
                    <th scope="col">Title</th>
                    <th scope="col">Importance</th>
                    <th scope="col"><span class="visually-hidden">Actions</span></th>
                </tr>
            </thead>
            <tbody>
                <?php foreach ($allMemories as $memory):
                    $id = (int)$memory['id'];
                    $title = (string)$memory['title'];
                    $date = !empty($memory['memory_date']) ? date('M d, Y', strtotime((string)$memory['memory_date'])) : 'N/A';
                    $category = (string)($memory['category'] ?? '') !== '' ? (string)$memory['category'] : 'General';
                    $importance = (string)($memory['importance'] ?? 'low');
                    ?>
                    <tr>
                        <td class="admin-cell-title" data-label="Title">
                            <strong><?= adminH($title) ?></strong>
                            <small><time datetime="<?= adminH((string)($memory['memory_date'] ?? '')) ?>"><?= adminH($date) ?></time> &middot; <?= adminH($category) ?></small>
                        </td>
                        <td data-label="Importance">
                            <?php if ($importance === 'high'): ?>
                                <span class="admin-badge admin-badge-danger">High</span>
                            <?php elseif ($importance === 'medium'): ?>
                                <span class="admin-badge admin-badge-warning">Medium</span>
                            <?php else: ?>
                                <span class="admin-badge admin-badge-info">Low</span>
                            <?php endif; ?>
                        </td>
                        <td class="admin-cell-actions" data-label="">
                            <div class="admin-action-buttons">
                                <a href="<?= adminH(FULL_BASE_PATH . 'admin/rmrp/edit?id=' . $id) ?>" class="admin-btn admin-btn-secondary admin-btn-sm" aria-label="Edit <?= adminH($title) ?>"><i class="bi bi-pencil" aria-hidden="true"></i><span>Edit</span></a>
                                <?= adminDeleteForm(FULL_BASE_PATH . 'admin/rmrp', ['delete' => $id], 'memory "' . $title . '"') ?>
                            </div>
                        </td>
                    </tr>
                <?php endforeach; ?>
            </tbody>
        </table>
    </div>
    <div class="admin-pagination-wrap"><?= renderPagination($currentPage, $totalPages, FULL_BASE_PATH . 'admin/rmrp') ?></div>
<?php else: ?>
    <?= adminEmptyState('dice-5', 'No memories yet.', FULL_BASE_PATH . 'admin/rmrp/create', 'Write your first memory') ?>
<?php endif; ?>

<?php include __DIR__ . '/../includes/footer.php'; ?>
