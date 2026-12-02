<?php
require_once dirname(__DIR__, 3) . '/config/setPath.php';
require_once dirname(__DIR__, 3) . '/global.php';
restrictDirectAccess();
verifyAdminAction();
require_once dirname(__DIR__, 3) . '/models/Auth.php';
require_once dirname(__DIR__, 3) . '/models/Tracker.php';
require_once dirname(__DIR__, 3) . '/includes/csrf.php';
require_once __DIR__ . '/../partials/helpers.php';
Auth::checkLogin();

$tracker = new Tracker();
$listUrl = FULL_BASE_PATH . 'admin/tracker-codes';

// Delete: POST with CSRF, then back here with a flash.
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['delete'])) {
    $deleteId = filter_var($_POST['id'] ?? null, FILTER_VALIDATE_INT);
    if (!CSRFProtection::validateToken($_POST['csrf_token'] ?? '')) {
        adminFlash('error', 'Your security token expired. Reload the page and try again.');
    } elseif ($deleteId === false || $deleteId < 1) {
        adminFlash('error', 'No tracker code was chosen.');
    } elseif ($tracker->deleteTrackerCode($deleteId)) {
        adminFlash('success', 'Tracker code deleted.');
    } else {
        adminFlash('error', 'The tracker code could not be deleted.');
    }
    header('Location: ' . $listUrl, true, 303);
    exit;
}

$trackerCodes = $tracker->getAllTrackerCodes();

$page = 'tracker-codes';
$pageTitle = 'Tracker Codes';
$actionButton = '<a href="' . adminH($listUrl . '/create') . '" class="admin-btn admin-btn-primary"><i class="bi bi-plus-lg" aria-hidden="true"></i>Add tracker code</a>';
include __DIR__ . '/../includes/header.php';
adminRenderFlash();
?>

<?php if (!$trackerCodes): ?>
    <?= adminEmptyState('code-slash', 'No tracker codes yet.', $listUrl . '/create', 'Add the first tracker code') ?>
<?php else: ?>
    <div class="admin-list">
        <table class="admin-table admin-table-stack">
            <thead>
                <tr>
                    <th scope="col">Name</th>
                    <th scope="col">Status</th>
                    <th scope="col"><span class="visually-hidden">Actions</span></th>
                </tr>
            </thead>
            <tbody>
                <?php foreach ($trackerCodes as $code): $codeId = (int)$code['id']; ?>
                <tr>
                    <td class="admin-cell-title"><strong><?= adminH($code['name'] ?? '') ?></strong></td>
                    <td data-label="Status">
                        <?php if (!empty($code['is_active'])): ?>
                            <span class="admin-badge admin-badge-success">Active</span>
                        <?php else: ?>
                            <span class="admin-badge">Inactive</span>
                        <?php endif; ?>
                    </td>
                    <td class="admin-cell-actions">
                        <div class="admin-action-buttons">
                            <a href="<?= adminH($listUrl . '/edit?id=' . $codeId) ?>" class="admin-btn admin-btn-sm"><i class="bi bi-pencil" aria-hidden="true"></i>Edit<span class="visually-hidden">: <?= adminH($code['name'] ?? '') ?></span></a>
                            <?= adminDeleteForm($listUrl, ['delete' => 1, 'id' => $codeId], '“' . ($code['name'] ?? 'this code') . '”') ?>
                        </div>
                    </td>
                </tr>
                <?php endforeach; ?>
            </tbody>
        </table>
    </div>
<?php endif; ?>

<?php include __DIR__ . '/../includes/footer.php'; ?>
